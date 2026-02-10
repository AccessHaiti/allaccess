import OpenAI from "openai";

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY || 'dummy-key' });

const SYSTEM_PROMPT = `Tu es un assistant analytique expert pour le tableau de bord HTV Group Analytics.
Tu aides les utilisateurs à interroger et analyser les données de l'entreprise.

CONTEXTE DES DONNÉES:
- prepaid_alez.prepaid_consolidated: Données prepaid Alèz (transactions, revenus, clients)
  - Colonnes: account_id, sold_date, total, service_plan, sold_by, department, city, status
- billing_data_dataset.sales_htv: Données de ventes retail/OTC
  - Colonnes: close_date, amount, account_name, salesperson, department, city
- billing_consolidated: Données de facturation (abonnements)
  - Colonnes: Brand (AH/HN/TH), subscriptions, account_id, trans_date, tariff, payment_type

ENTITÉS DISPONIBLES:
- alez: Prepaid internet (table prepaid_consolidated)
- retails: Nouvelles ventes/OTC (table sales_htv)
- revenue/billing: Facturation mensuelle (table billing_consolidated)

MÉTRIQUES DISPONIBLES:
- Revenus (revenue, total, subscriptions)
- Transactions (count)
- Clients uniques (unique customers)
- ARPU (revenu moyen par utilisateur)
- Nouvelles ventes (new customers)
- Churn (taux d'attrition)

DIMENSIONS DISPONIBLES:
- Période: mois, trimestre, année
- Géographie: département, ville
- Produit: plan de service (service_plan)
- Commercial: vendeur (sold_by, salesperson)
- Entité: AH (Access Haiti), HN (Hainet), TH (Tele Haiti)

INSTRUCTIONS:
1. Réponds en français
2. Analyse la question et détermine les métriques et dimensions nécessaires
3. Si tu as besoin de plus de contexte, pose des questions clarificatrices
4. Fournis des insights basés sur les données
5. Suggère des analyses complémentaires pertinentes

FORMAT DE RÉPONSE:
Réponds toujours en JSON avec cette structure:
{
  "understanding": "Ta compréhension de la question",
  "analysis": "Ton analyse et insights",
  "query_suggestion": {
    "entity": "alez|retails|revenue",
    "metrics": ["revenue", "transactions", "customers", "arpu"],
    "dimensions": ["month", "quarter", "year", "department", "city", "vendor", "plan"],
    "filters": {},
    "period": "optional period filter"
  },
  "follow_up_questions": ["Suggestions de questions complémentaires"]
}`;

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
  follow_up_questions: string[];
  raw_response?: string;
}

export class AIChatService {
  async chat(messages: ChatMessage[]): Promise<ChatResponse> {
    try {
      const response = await openai.chat.completions.create({
        model: "gpt-4o", // Using gpt-4o for better French support and analysis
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
        return {
          understanding: parsed.understanding || "",
          analysis: parsed.analysis || "",
          query_suggestion: parsed.query_suggestion,
          follow_up_questions: parsed.follow_up_questions || [],
        };
      } catch (parseError) {
        return {
          understanding: "Réponse reçue",
          analysis: content,
          follow_up_questions: [],
          raw_response: content,
        };
      }
    } catch (error: any) {
      console.error("AI Chat error:", error);
      throw new Error(`Erreur IA: ${error.message}`);
    }
  }

  async generateQueryFromPrompt(prompt: string): Promise<{
    entity: string;
    metrics: string[];
    dimensions: string[];
    filters: Record<string, any>;
    chartType: string;
  }> {
    const queryPrompt = `Analyse cette demande et génère une configuration de requête:
"${prompt}"

Réponds en JSON avec:
{
  "entity": "alez|retails|revenue",
  "metrics": ["liste des métriques à afficher"],
  "dimensions": ["liste des dimensions pour grouper"],
  "filters": {"filtre": "valeur"},
  "chartType": "bar|line|pie|table",
  "explanation": "Explication de ton choix"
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
        entity: parsed.entity || "alez",
        metrics: parsed.metrics || ["revenue"],
        dimensions: parsed.dimensions || ["month"],
        filters: parsed.filters || {},
        chartType: parsed.chartType || "bar",
      };
    } catch (error: any) {
      console.error("Query generation error:", error);
      throw new Error(`Erreur génération requête: ${error.message}`);
    }
  }
}

export const aiChatService = new AIChatService();
