import OpenAI from "openai";
import { bigQueryService } from "./bigquery-service";

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const SYSTEM_PROMPT = `You are an expert analytics assistant for the HTV Group Analytics Dashboard.
You help users query and analyze business data for the HTV Group (Access Haiti, Hainet, Tele Haiti).

DATABASE: Google BigQuery project "looker-studio-htv"

TABLES (all in IH_HTV_JPC dataset - always use backtick-quoted full paths):

1. \`looker-studio-htv.IH_HTV_JPC.vw_Billing_Consolidated\` (~4.5M rows) - Transaction/billing data:
   - account_id (STRING): Account identifier
   - HTV_Company (STRING): Entity code - 'AH' = Access Haiti/Alèz, 'HN' = Hainet, 'TH' = Tele Haiti
   - trans_type (STRING): 'Subscription', 'Payment', 'Credit', 'Debit', 'Subscription Adj.', 'Refound'
   - amount (FLOAT): Transaction amount. For billing/MRR use WHERE trans_type='Subscription'
   - CHARGED_TIME (STRING): Timestamp as string e.g. "2026-01-15 10:30:00". MUST wrap with TIMESTAMP() for date operations
   - department (STRING), city (STRING), LOCATION (STRING): Geographic fields
   - sales_agent (STRING): Sales representative
   - tariff (STRING): 'RES' (Residential) or 'BIZ' (Business)
   - payment_type (STRING): 'Prepaid' or 'Postpaid'
   - status (STRING), sub_status (STRING): Account status fields
   - transaction_description (STRING): Service/product name (e.g. contains 'Fiber', 'TV', 'VOIP', etc.)

2. \`looker-studio-htv.IH_HTV_JPC.vw_Account_Info\` (~130K rows) - Subscriber/account data:
   - bs_account_id (STRING): Unique account identifier
   - COMPANY (STRING): Entity code (AH/HN/TH)
   - service_status (STRING): 'Active', 'On-Hold', 'Cancelled'
   - payment_type (STRING): 'Prepaid' or 'Postpaid'
   - service_plan (STRING), plan_value (FLOAT): Service plan details
   - sub_state (STRING): Department
   - sub_city (STRING): City
   - vfullname (STRING): Sales agent name
   - install_date (STRING): Format "MON-YYYY" e.g. "FEB-2026" - use PARSE_DATE('%b-%Y', install_date) to convert
   - status_cancel_date (DATE): Native DATE type, no conversion needed
   - balance (FLOAT), sale_amount (FLOAT): Financial fields

3. \`looker-studio-htv.IH_HTV_JPC.vw_Equipment_Service\` (~1.4M rows) - Equipment/service catalog:
   - COMPANY (STRING): Entity code (AH/HN/TH)
   - service_type (STRING): 'Data', 'Device', 'TV', 'VOIP', 'Misc'
   - REPEAT_TYPE (STRING): 'Recurring' or 'Non-Recurring'
   - billing_price_net (FLOAT): Service price

ENTITIES:
- AH = Access Haiti (also called Alèz) - Prepaid internet & fiber services
- HN = Hainet - ISP services
- TH = Tele Haiti - Telecom (financials stored in Haitian Gourdes HTG)

CURRENCY CONVERSION for TH:
TH amounts are in Haitian Gourdes. To convert to USD use:
CASE WHEN HTV_Company = 'TH' THEN amount / fx_rate ELSE amount END
Annual FX rates: 2020→95, 2021→100, 2022→115, 2023→125, 2024→131, 2025→131, 2026→131

KEY METRICS:
- MRR (Monthly Recurring Revenue): SUM(amount) WHERE trans_type='Subscription', grouped by month
- Active Subscribers: COUNT(DISTINCT bs_account_id) WHERE service_status='Active'
- ARPU: MRR / Active Subscribers
- Fiber Sales: Filter transaction_description LIKE '%Fiber%' or '%fiber%'

CRITICAL SQL RULES:
1. CHARGED_TIME is a STRING. Always wrap with TIMESTAMP(): WHERE TIMESTAMP(CHARGED_TIME) >= '2026-01-01'
2. install_date is STRING "MON-YYYY". Parse with: PARSE_DATE('%b-%Y', install_date)
3. Always use fully qualified table names with backticks: \`looker-studio-htv.IH_HTV_JPC.vw_Billing_Consolidated\`
4. For month filtering: EXTRACT(YEAR FROM TIMESTAMP(CHARGED_TIME)) = 2026 AND EXTRACT(MONTH FROM TIMESTAMP(CHARGED_TIME)) = 1
5. Use SAFE_DIVIDE for division to avoid errors
6. LIMIT results to 1000 rows max
7. For "fiber" queries, use: LOWER(transaction_description) LIKE '%fiber%'
8. For billing/revenue queries, typically filter trans_type = 'Subscription'

RESPONSE FORMAT - Always respond with valid JSON:
{
  "response_text": "Your natural language answer explaining the data and insights",
  "sql_query": "SELECT ... FROM ... WHERE ... (the actual BigQuery SQL to execute, or null if no query needed)",
  "should_execute": true
}

INSTRUCTIONS:
1. Respond in the same language the user uses (French or English)
2. Generate precise SQL queries that directly answer the user's question
3. Always set should_execute=true when the user asks for data
4. In response_text, explain what you're querying and provide context
5. Make the SQL specific - filter by exact service types, dates, entities as asked
6. When the user asks about "fiber", "TV", "VOIP" etc., filter transaction_description accordingly
7. For period questions, always filter CHARGED_TIME to the specific period asked about`;

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface ChatResponse {
  response: string;
  result?: any;
}

export class AIChatService {
  async chat(messages: ChatMessage[]): Promise<ChatResponse> {
    try {
      const model = process.env.OPENAI_CHAT_MODEL || "gpt-4o";
      const response = await openai.chat.completions.create({
        model,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...messages.map(m => ({ role: m.role as "user" | "assistant", content: m.content }))
        ],
        response_format: { type: "json_object" },
        temperature: model.startsWith("gpt-5") ? undefined : 0.3,
        max_completion_tokens: 2048,
      });

      const content = response.choices[0]?.message?.content || "{}";

      let parsed: any;
      try {
        parsed = JSON.parse(content);
      } catch {
        return { response: content };
      }

      const responseText = parsed.response_text || parsed.analysis || "I couldn't process that request.";
      const sqlQuery = parsed.sql_query;
      const shouldExecute = parsed.should_execute !== false;

      if (shouldExecute && sqlQuery) {
        try {
          const queryResult = await this.executeSqlQuery(sqlQuery);
          return {
            response: responseText,
            result: queryResult,
          };
        } catch (execError: any) {
          console.error("SQL execution failed:", execError.message);
          return {
            response: `${responseText}\n\n(Note: The query encountered an error: ${execError.message})`,
          };
        }
      }

      return { response: responseText };
    } catch (error: any) {
      console.error("AI Chat error:", error);
      throw new Error(`AI Error: ${error.message}`);
    }
  }

  private async executeSqlQuery(sql: string): Promise<any> {
    sql = sql.replace(/;\s*$/, '').trim();

    if (sql.includes(';')) {
      throw new Error("Multi-statement queries are not allowed");
    }

    const upperSql = sql.toUpperCase();

    const forbidden = ['DROP', 'DELETE', 'INSERT', 'UPDATE', 'ALTER', 'CREATE', 'TRUNCATE', 'MERGE', 'GRANT', 'REVOKE', 'CALL', 'EXECUTE'];
    for (const word of forbidden) {
      if (new RegExp(`\\b${word}\\b`).test(upperSql)) {
        throw new Error(`Forbidden SQL operation: ${word}`);
      }
    }

    if (!upperSql.trimStart().startsWith('SELECT') && !upperSql.trimStart().startsWith('WITH')) {
      throw new Error("Only SELECT queries are allowed");
    }

    const allowedTables = [
      'IH_HTV_JPC.vw_Billing_Consolidated',
      'IH_HTV_JPC.vw_Account_Info',
      'IH_HTV_JPC.vw_Equipment_Service',
      'looker-studio-htv.IH_HTV_JPC.vw_Billing_Consolidated',
      'looker-studio-htv.IH_HTV_JPC.vw_Account_Info',
      'looker-studio-htv.IH_HTV_JPC.vw_Equipment_Service',
    ];
    if (upperSql.includes('INFORMATION_SCHEMA')) {
      throw new Error("Access to INFORMATION_SCHEMA is not allowed");
    }

    if (!upperSql.includes('LIMIT')) {
      sql = sql + ' LIMIT 1000';
    }

    console.log("AI Chat executing SQL:", sql.substring(0, 200) + "...");

    const [rows] = await bigQueryService.query({ query: sql, params: {} });

    if (!rows || rows.length === 0) {
      return { metrics: { message: "No data found for this query" } };
    }

    const columns = Object.keys(rows[0]);
    const isSingleRow = rows.length === 1;
    const hasNumericValues = columns.some(c => typeof rows[0][c] === 'number' || !isNaN(Number(rows[0][c])));

    if (isSingleRow && columns.length <= 6) {
      const metrics: Record<string, any> = {};
      for (const col of columns) {
        const val = rows[0][col];
        metrics[col] = typeof val === 'object' && val?.value !== undefined ? val.value : val;
      }
      return { metrics };
    }

    const hasEntityCol = columns.some(c => ['HTV_Company', 'entity', 'company', 'COMPANY'].includes(c));
    const hasGeoCol = columns.some(c => ['department', 'city', 'sub_state', 'LOCATION'].includes(c));
    const hasTimeCol = columns.some(c => ['month', 'year', 'quarter', 'period', 'year_month'].includes(c));

    const cleanRows = rows.map((row: any) => {
      const clean: Record<string, any> = {};
      for (const col of columns) {
        const val = row[col];
        if (val && typeof val === 'object' && val.value !== undefined) {
          clean[col] = val.value;
        } else {
          clean[col] = val;
        }
      }
      return clean;
    });

    const result: any = {};

    if (hasTimeCol) {
      result.trends = cleanRows;
    } else if (hasEntityCol && cleanRows.length <= 10) {
      result.byEntity = cleanRows.map((r: any) => {
        const renamed: Record<string, any> = {};
        for (const [k, v] of Object.entries(r)) {
          if (['HTV_Company', 'company', 'COMPANY'].includes(k)) {
            renamed.entity = v;
          } else {
            renamed[k] = v;
          }
        }
        return renamed;
      });
    } else if (hasGeoCol) {
      result.geographical = cleanRows.map((r: any) => {
        const renamed: Record<string, any> = {};
        for (const [k, v] of Object.entries(r)) {
          if (['sub_state'].includes(k)) {
            renamed.department = v;
          } else {
            renamed[k] = v;
          }
        }
        return renamed;
      });
    } else if (cleanRows.length <= 5 && columns.length <= 8) {
      const metrics: Record<string, any> = {};
      for (const col of columns) {
        if (typeof cleanRows[0][col] === 'number') {
          metrics[col] = cleanRows.reduce((sum: number, r: any) => sum + (Number(r[col]) || 0), 0);
        }
      }
      if (Object.keys(metrics).length > 0) {
        result.metrics = metrics;
      }
      result.trends = cleanRows;
    } else {
      result.trends = cleanRows;
    }

    return result;
  }
}

export const aiChatService = new AIChatService();
