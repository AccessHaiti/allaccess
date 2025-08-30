import { useState } from "react";
import { Filter, ChevronDown, X } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import type { Entity, Filters } from "@shared/schema";

interface FiltersBarProps {
  selectedEntity: Entity;
  onEntityChange: (entity: Entity) => void;
  filters: Filters;
  onFiltersChange: (filters: Filters) => void;
}

interface FilterOption {
  id: string;
  label: string;
  icon: string;
  options: string[];
  defaultValue: string;
}

export default function FiltersBar({ selectedEntity, onEntityChange, filters, onFiltersChange }: FiltersBarProps) {
  const { data: geoData } = useQuery({
    queryKey: ["/api/analytics", selectedEntity, "geographical"],
  });

  const { data: metrics } = useQuery({
    queryKey: ["/api/analytics", selectedEntity, "metrics"],
  });

  // Extract unique departments and cities from geo data
  const departments = geoData && Array.isArray(geoData) ? Array.from(new Set(geoData.map((item: any) => item.department))) : [];
  const cities = geoData && Array.isArray(geoData) ? Array.from(new Set(geoData.map((item: any) => item.city))) : [];

  // Get filter options from BigQuery
  const { data: filterData } = useQuery({
    queryKey: ["/api/analytics", selectedEntity, "filter-options"],
  });

  const filterOptions: FilterOption[] = [
    {
      id: "periode",
      label: "Période",
      icon: "📅",
      options: ["Toute la période", "Aujourd'hui", "Cette semaine", "Ce mois", "Ce trimestre", "Cette année"],
      defaultValue: "Toute la période"
    },
    {
      id: "departement", 
      label: `Département (${departments.length})`,
      icon: "🏛️",
      options: ["Tous les départements", ...departments.sort()],
      defaultValue: "Tous les départements"
    },
    {
      id: "ville",
      label: `Ville (${cities.length})`,
      icon: "🏙️", 
      options: ["Toutes les villes", ...cities.sort()],
      defaultValue: "Toutes les villes"
    },
    {
      id: "vendeur",
      label: `Vendeur (${((filterData as any)?.vendors?.length || 0)})`,
      icon: "👤",
      options: ["Tous les vendeurs", ...((filterData as any)?.vendors || [])],
      defaultValue: "Tous les vendeurs"
    },
    {
      id: "plan",
      label: `Plan (${((filterData as any)?.plans?.length || 0)})`,
      icon: "📋",
      options: ["Tous les plans", ...((filterData as any)?.plans || [])],
      defaultValue: "Tous les plans"
    }
  ];

  const handleFilterChange = (filterId: string, value: string) => {
    const isDefaultValue = value.startsWith("Tous") || value.startsWith("Toute");
    onFiltersChange({
      ...filters,
      [filterId]: isDefaultValue ? undefined : value
    });
  };

  const clearAllFilters = () => {
    onFiltersChange({});
  };

  const activeFiltersCount = Object.values(filters).filter(Boolean).length;

  return (
    <div className="bg-gray-50 border-b border-gray-200 px-4 py-3">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center space-x-4">
          {/* Filter Icon and Label */}
          <div className="flex items-center space-x-2 text-gray-600">
            <Filter className="w-4 h-4" />
            <span className="text-sm font-medium">Filtres</span>
          </div>

          {/* Filter Dropdowns */}
          <div className="flex items-center space-x-3 flex-wrap">
            {filterOptions.map((filter) => {
              const currentValue = filters[filter.id as keyof Filters] || filter.defaultValue;
              
              return (
                <div key={filter.id} className="flex items-center">
                  <Select 
                    value={currentValue} 
                    onValueChange={(value) => handleFilterChange(filter.id, value)}
                  >
                    <SelectTrigger 
                      className={`bg-white border border-gray-200 text-gray-700 text-sm min-w-[140px] h-8 ${
                        filters[filter.id as keyof Filters] ? 'ring-2 ring-blue-500 border-blue-500' : ''
                      }`}
                      data-testid={`select-${filter.id}`}
                    >
                      <div className="flex items-center space-x-2">
                        <span className="text-sm">{filter.icon}</span>
                        <span className="text-sm font-medium">{filter.label}</span>
                      </div>
                      <ChevronDown className="w-3 h-3 ml-auto" />
                    </SelectTrigger>
                    <SelectContent>
                      {filter.options.map((option) => (
                        <SelectItem 
                          key={option} 
                          value={option}
                          className="text-sm"
                        >
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  
                  {/* Active filter indicator */}
                  {filters[filter.id as keyof Filters] && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="ml-1 h-6 w-6 p-0 hover:bg-red-100"
                      onClick={() => handleFilterChange(filter.id, filter.defaultValue)}
                      data-testid={`clear-${filter.id}`}
                    >
                      <X className="w-3 h-3 text-gray-500" />
                    </Button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Clear All Filters Button */}
          <div className="ml-auto flex items-center space-x-2">
            {activeFiltersCount > 0 && (
              <div className="flex items-center space-x-2">
                <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full font-medium">
                  {activeFiltersCount} filtre{activeFiltersCount > 1 ? 's' : ''}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearAllFilters}
                  className="text-sm text-gray-500 hover:text-gray-700 h-7"
                  data-testid="button-clear-filters"
                >
                  Effacer tout
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}