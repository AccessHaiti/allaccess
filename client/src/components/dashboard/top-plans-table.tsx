import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatNumber } from "@/lib/formatters";
import type { Entity } from "@shared/schema";

interface TopPlansTableProps {
  entity: Entity;
}

export default function TopPlansTable({ entity }: TopPlansTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  
  const { data: planData, isLoading } = useQuery({
    queryKey: ["/api/analytics", entity, "plans"],
  });

  if (isLoading) {
    return (
      <div className="lg:col-span-2">
        <Card>
          <CardContent className="p-6">
            <div className="animate-pulse">
              <div className="h-6 bg-muted rounded mb-4"></div>
              <div className="h-96 bg-muted rounded"></div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!planData) {
    return (
      <div className="lg:col-span-2">
        <Card>
          <CardContent className="p-6">
            <div className="text-center py-20 text-muted-foreground">
              Failed to load plans data
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Filter and sort plans
  const filteredPlans = planData
    .filter(plan => 
      plan.plan.toLowerCase().includes(searchTerm.toLowerCase())
    )
    .sort((a, b) => b.revenue - a.revenue);

  const displayedPlans = searchTerm ? filteredPlans : filteredPlans.slice(0, 10);

  return (
    <div className="lg:col-span-2">
      <Card data-testid="card-top-plans">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-semibold text-foreground">Top Performance par Plan</h3>
              <p className="text-sm text-muted-foreground">Classé par chiffre d'affaires total</p>
            </div>
            <div className="flex items-center space-x-2">
              <div className="relative">
                <Input
                  type="text"
                  placeholder="Rechercher plans..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="text-sm pr-8"
                  data-testid="input-search-plans"
                />
                <Search className="absolute right-2 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              </div>
            </div>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-2 font-medium text-muted-foreground">Rang</th>
                  <th className="text-left py-3 px-2 font-medium text-muted-foreground">Plan de Service</th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">Transactions</th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">Clients</th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">Chiffre d'Affaires</th>
                  <th className="text-right py-3 px-2 font-medium text-muted-foreground">ARPU</th>
                </tr>
              </thead>
              <tbody>
                {displayedPlans.map((plan, index) => (
                  <tr 
                    key={plan.plan} 
                    className="border-b border-border hover:bg-muted/50 transition-colors"
                    data-testid={`row-plan-${index}`}
                  >
                    <td className="py-3 px-2 font-medium text-foreground">{index + 1}</td>
                    <td className="py-3 px-2 text-foreground font-medium">{plan.plan}</td>
                    <td className="py-3 px-2 text-right text-foreground">{formatNumber(plan.transactions)}</td>
                    <td className="py-3 px-2 text-right text-foreground">{formatNumber(plan.customers)}</td>
                    <td className="py-3 px-2 text-right font-medium text-foreground">{formatCurrency(plan.revenue)}</td>
                    <td className="py-3 px-2 text-right text-foreground">{formatCurrency(plan.arpu)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          <div className="mt-4 flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Affichage de {displayedPlans.length} sur {planData.length} plans
            </p>
            {!searchTerm && planData.length > 10 && (
              <Button variant="link" className="text-sm font-medium" data-testid="button-show-all-plans">
                Voir Tous les Plans →
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}