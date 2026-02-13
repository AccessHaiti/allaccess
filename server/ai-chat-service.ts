import OpenAI from "openai";
import { bigQueryService } from "./bigquery-service";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY || 'dummy-key' });

const SYSTEM_PROMPT = `You are an expert analytics assistant for the HTV Group Analytics Dashboard.
You help users query and analyze business data for the HTV Group (Access Haiti, Hainet, Tele Haiti).

DATA SOURCES (BigQuery - IH_HTV_JPC dataset):

1. **vw_Billing_Consolidated** (~4.5M rows) - Transaction/billing data:
   - account_id: Account identifier
   - HTV_Company: Entity (AH = Access Haiti/Alèz, HN = Hainet, TH = Tele Haiti)
   - trans_type: Transaction type (Subscription, Payment, Credit, Debit, Subscription Adj., Refound)
   - amount: Transaction amount (use with trans_type='Subscription' for billing/MRR)
   - CHARGED_TIME: String timestamp (e.g., "2026-02-09 23:24:29") - wrap with TIMESTAMP() for date ops
   - department, city, LOCATION: Geographic fields
   - sales_agent: Sales representative
   - tariff: Customer segment (RES = Residential, BIZ = Business)
   - payment_type: Prepaid or Postpaid
   - status, sub_status: Account status
   - transaction_description: Service/product name

2. **vw_Account_Info** (~130K rows) - Subscriber/account data:
   - bs_account_id: Unique account identifier
   - COMPANY: Entity (AH/HN/TH)
   - service_status: Account status (Active, On-Hold, Cancelled)
   - payment_type: Prepaid or Postpaid
   - service_plan, plan_value: Service plan details
   - sub_state: Department, sub_city: City
   - vfullname: Sales agent name
   - install_date: STRING format "MON-YYYY" (e.g., "FEB-2026")
   - status_cancel_date: DATE type
   - balance, sale_amount: Financial fields

3. **vw_Equipment_Service** (~1.4M rows) - Equipment/service catalog:
   - COMPANY: Entity (AH/HN/TH)
   - service_type: Data, Device, TV, VOIP, Misc
   - REPEAT_TYPE: Recurring or Non-Recurring
   - billing_price_net: Service price

ENTITIES:
- AH = Access Haiti (also called Alèz) - Prepaid internet
- HN = Hainet - ISP services
- TH = Tele Haiti - Telecom (financials in Haitian Gourdes, converted to USD)

KEY METRICS:
- MRR/MRB (Monthly Recurring Billing): SUM of amount WHERE trans_type='Subscription'
- Active Subscribers: COUNT of accounts WHERE service_status='Active'
- ARPU: MRR / Active Subscribers
- Churn Rate: Lost customers / Previous month customers
- New Customers: Accounts with install_date in given month
- Revenue by entity, department, city, payment type, tariff

CURRENCY: TH data is in Haitian Gourdes (HTG), converted to USD using annual exchange rates.

INSTRUCTIONS:
1. Respond in the same language the user uses (French or English)
2. Analyze the question and determine what data is needed
3. Provide clear, actionable insights
4. When you can answer from your knowledge of the data structure, do so directly
5. Suggest follow-up analyses when relevant
6. Use specific numbers and percentages when available

RESPONSE FORMAT - Always respond in JSON:
{
  "understanding": "Your understanding of the question",
  "analysis": "Your detailed analysis with insights and recommendations",
  "query_suggestion": {
    "entity": "AH|HN|TH|all",
    "metrics": ["billing", "subscribers", "arpu", "transactions", "new_customers", "churn"],
    "dimensions": ["month", "quarter", "year", "department", "city", "payment_type", "tariff", "plan"],
    "filters": {},
    "period": "optional period like 2025 or 2024-Q1"
  },
  "should_execute": true,
  "follow_up_questions": ["Suggested follow-up questions"]
}

Set "should_execute" to true when the user is asking for actual data that can be retrieved.`;

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface ChatResponse {
  understanding: string;
  analysis: string;
  query_suggestion?: {
    entity: string;
    metrics: string[];
    dimensions: string[];
    filters: Record<string, string>;
    period?: string;
  };
  should_execute?: boolean;
  follow_up_questions: string[];
  raw_response?: string;
  executed_result?: any;
}

export class AIChatService {
  async chat(messages: ChatMessage[]): Promise<ChatResponse> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...messages.map(m => ({ role: m.role as "user" | "assistant", content: m.content }))
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 2048,
      });

      const content = response.choices[0]?.message?.content || "{}";
      
      try {
        const parsed = JSON.parse(content);
        const result: ChatResponse = {
          understanding: parsed.understanding || "",
          analysis: parsed.analysis || "",
          query_suggestion: parsed.query_suggestion,
          should_execute: parsed.should_execute || false,
          follow_up_questions: parsed.follow_up_questions || [],
        };

        if (result.should_execute && result.query_suggestion) {
          try {
            const executedData = await this.executeQuerySuggestion(result.query_suggestion);
            result.executed_result = executedData;
          } catch (execError: any) {
            console.error("Failed to execute suggested query:", execError.message);
          }
        }

        return result;
      } catch (parseError) {
        return {
          understanding: "",
          analysis: content,
          follow_up_questions: [],
          raw_response: content,
        };
      }
    } catch (error: any) {
      console.error("AI Chat error:", error);
      throw new Error(`AI Error: ${error.message}`);
    }
  }

  private async executeQuerySuggestion(suggestion: {
    entity: string;
    metrics: string[];
    dimensions: string[];
    filters: Record<string, string>;
    period?: string;
  }): Promise<any> {
    const queryFilters: any = { ...suggestion.filters };
    if (suggestion.period && suggestion.period !== 'all') {
      queryFilters.periode = suggestion.period;
    }

    const entity = suggestion.entity?.toLowerCase() || 'all';
    const result: any = {};

    const hasMetricRequest = suggestion.metrics.some(m => 
      ['billing', 'revenue', 'subscribers', 'transactions', 'customers', 'arpu', 'new_customers'].includes(m)
    );
    const hasTrendRequest = suggestion.dimensions.some(d => 
      ['month', 'quarter', 'year'].includes(d)
    );
    const hasGeoRequest = suggestion.dimensions.some(d => 
      ['department', 'city'].includes(d)
    );

    const mappedEntity = (entity === 'all' || entity === 'th') ? 'revenue' :
                         entity === 'ah' ? 'alez' :
                         entity === 'hn' ? 'retails' : entity;

    if (hasMetricRequest) {
      try {
        result.metrics = await bigQueryService.getAnalyticsMetrics(mappedEntity, queryFilters);
      } catch (e: any) {
        console.error(`Metrics query failed:`, e.message);
      }
    }

    if (hasTrendRequest) {
      try {
        if (mappedEntity === 'revenue') {
          result.trends = await bigQueryService.getRevenueTrends('revenue');
        } else {
          result.trends = await bigQueryService.getAnalyticsTrends(mappedEntity, queryFilters);
        }
      } catch (e: any) {
        console.error(`Trends query failed:`, e.message);
      }
    }

    if (hasGeoRequest) {
      try {
        const geoEntity = mappedEntity === 'revenue' ? 'alez' : mappedEntity;
        result.geographical = await bigQueryService.getGeographicalData(geoEntity, queryFilters);
      } catch (e: any) {
        console.error(`Geo query failed:`, e.message);
      }
    }

    if (entity === 'all' || mappedEntity === 'revenue') {
      try {
        result.byEntity = await bigQueryService.getRevenueByEntity('revenue');
      } catch (e: any) {
        console.error("Entity breakdown failed:", e.message);
      }
    }

    return result;
  }

  async generateQueryFromPrompt(prompt: string): Promise<{
    entity: string;
    metrics: string[];
    dimensions: string[];
    filters: Record<string, any>;
    chartType: string;
  }> {
    const queryPrompt = `Analyze this request and generate a query configuration:
"${prompt}"

Respond in JSON with:
{
  "entity": "AH|HN|TH|all",
  "metrics": ["list of metrics to display"],
  "dimensions": ["list of dimensions to group by"],
  "filters": {"filter": "value"},
  "chartType": "bar|line|pie|table",
  "explanation": "Explanation of your choice"
}`;

    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: queryPrompt }
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 1024,
      });

      const content = response.choices[0]?.message?.content || "{}";
      const parsed = JSON.parse(content);
      
      return {
        entity: parsed.entity || "all",
        metrics: parsed.metrics || ["billing"],
        dimensions: parsed.dimensions || ["month"],
        filters: parsed.filters || {},
        chartType: parsed.chartType || "bar",
      };
    } catch (error: any) {
      console.error("Query generation error:", error);
      throw new Error(`Query generation error: ${error.message}`);
    }
  }
}

export const aiChatService = new AIChatService();
