import { useState } from "react";
import { Filter, ChevronDown, X, Menu, Settings } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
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
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  
  const { data: geoData, isLoading: geoLoading } = useQuery({
    queryKey: ["/api/analytics", selectedEntity, "geographical"],
  });

  const { data: metrics, isLoading: metricsLoading } = useQuery({
    queryKey: ["/api/analytics", selectedEntity, "metrics"],
  });

  // Extract unique departments and cities from geo data
  const departments = geoData && Array.isArray(geoData) ? Array.from(new Set(geoData.map((item: any) => item.department))) : [];
  const cities = geoData && Array.isArray(geoData) ? Array.from(new Set(geoData.map((item: any) => item.city))) : [];

  // Get filter options from BigQuery
  const { data: filterData, isLoading: filterLoading } = useQuery({
    queryKey: ["/api/analytics", selectedEntity, "filter-options"],
  });
  
  const isLoadingFilters = geoLoading || metricsLoading || filterLoading;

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
      label: departments.length > 0 ? `Départements (${departments.length})` : "Départements",
      icon: "🏛️",
      options: ["Tous les départements", ...departments.sort()],
      defaultValue: "Tous les départements"
    },
    {
      id: "ville",
      label: cities.length > 0 ? `Villes (${cities.length})` : "Villes",
      icon: "🏙️", 
      options: ["Toutes les villes", ...cities.sort()],
      defaultValue: "Toutes les villes"
    },
    {
      id: "vendeur",
      label: ((filterData as any)?.vendors?.length || 0) > 0 ? `Vendeurs (${((filterData as any)?.vendors?.length || 0)})` : "Vendeurs",
      icon: "👤",
      options: ["Tous les vendeurs", ...((filterData as any)?.vendors || [])],
      defaultValue: "Tous les vendeurs"
    },
    {
      id: "plan",
      label: ((filterData as any)?.plans?.length || 0) > 0 ? `Plans (${((filterData as any)?.plans?.length || 0)})` : "Plans",
      icon: "📋",
      options: ["Tous les plans", ...((filterData as any)?.plans || [])],
      defaultValue: "Tous les plans"
    }
  ];
  
  // Simplified labels for mobile
  const mobileFilterOptions = filterOptions.map(filter => ({
    ...filter,
    label: filter.id === "periode" ? "Période" :
           filter.id === "departement" ? "Départements" :
           filter.id === "ville" ? "Villes" :
           filter.id === "vendeur" ? "Vendeurs" :
           filter.id === "plan" ? "Plans" : filter.label
  }));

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
  
  const FilterDropdowns = ({ options, mobile = false }: { options: FilterOption[], mobile?: boolean }) => (
    <>
      {options.map((filter) => {
        const currentValue = filters[filter.id as keyof Filters] || filter.defaultValue;
        
        return (
          <div key={filter.id} className={`flex items-center ${mobile ? 'mb-4' : ''}`}>
            <Select 
              value={currentValue} 
              onValueChange={(value) => handleFilterChange(filter.id, value)}
              disabled={isLoadingFilters}
            >
              <SelectTrigger 
                className={`bg-white border border-gray-200 text-gray-700 ${
                  mobile 
                    ? 'text-sm min-w-full h-10' 
                    : 'text-xs sm:text-sm min-w-[100px] sm:min-w-[120px] h-8'
                } ${
                  filters[filter.id as keyof Filters] ? 'ring-2 ring-blue-500 border-blue-500' : ''
                } ${
                  isLoadingFilters ? 'opacity-50 cursor-not-allowed' : ''
                }`}
                data-testid={`select-${filter.id}`}
              >
                <div className={`flex items-center ${
                  mobile ? 'space-x-3' : 'space-x-1 sm:space-x-2'
                }`}>
                  <span className={mobile ? 'text-lg' : 'text-xs sm:text-sm'}>{filter.icon}</span>
                  <span className={`font-medium truncate ${
                    mobile ? 'text-sm' : 'text-xs sm:text-sm'
                  }`}>
                    {mobile ? filter.label.replace(/\(\d+\)/, '') : filter.label}
                  </span>
                </div>
                <ChevronDown className={`ml-auto flex-shrink-0 ${
                  mobile ? 'w-4 h-4' : 'w-3 h-3'
                }`} />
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
                className={`ml-2 p-0 hover:bg-red-100 ${
                  mobile ? 'h-8 w-8' : 'h-6 w-6'
                }`}
                onClick={() => handleFilterChange(filter.id, filter.defaultValue)}
                data-testid={`clear-${filter.id}`}
              >
                <X className={`text-gray-500 ${
                  mobile ? 'w-4 h-4' : 'w-3 h-3'
                }`} />
              </Button>
            )}
          </div>
        );
      })}
    </>
  );

  return (
    <div className="bg-gray-50 border-b border-gray-200 px-4 py-3">
      <div className="max-w-7xl mx-auto">
        {/* Desktop Filters */}
        <div className="hidden lg:flex lg:items-center lg:space-x-4">
          {/* Filter Icon and Label */}
          <div className="flex items-center space-x-2 text-gray-600 flex-shrink-0">
            <Filter className="w-4 h-4" />
            <span className="text-sm font-medium">Filtres</span>
          </div>

          {/* Filter Dropdowns */}
          <div className="flex items-center space-x-3 flex-wrap gap-y-2">
            <FilterDropdowns options={filterOptions} />
          </div>

          {/* Clear All Filters Button */}
          <div className="flex items-center space-x-2 ml-auto">
            {activeFiltersCount > 0 && (
              <div className="flex items-center space-x-2">
                <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full font-medium flex-shrink-0">
                  {activeFiltersCount} filtre{activeFiltersCount > 1 ? 's' : ''}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearAllFilters}
                  className="text-sm text-gray-500 hover:text-gray-700 h-7 flex-shrink-0"
                  data-testid="button-clear-filters"
                >
                  Effacer tout
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Filters */}
        <div className="lg:hidden">
          <div className="flex items-center justify-between">
            {/* Filter Icon and Label */}
            <div className="flex items-center space-x-2 text-gray-600">
              <Filter className="w-4 h-4" />
              <span className="text-sm font-medium">Filtres</span>
              {activeFiltersCount > 0 && (
                <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full font-medium ml-2">
                  {activeFiltersCount}
                </span>
              )}
            </div>

            {/* Mobile Filter Button */}
            <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="bg-white border-gray-200 text-gray-700 h-8"
                >
                  <Settings className="w-4 h-4 mr-2" />
                  Configurer
                </Button>
              </SheetTrigger>
              <SheetContent side="bottom" className="h-[80vh] p-0">
                <div className="p-6 h-full overflow-y-auto">
                  <SheetTitle className="text-lg font-semibold mb-6 flex items-center">
                    <Filter className="w-5 h-5 mr-2" />
                    Configuration des filtres
                  </SheetTitle>
                  
                  <div className="space-y-6">
                    <FilterDropdowns options={mobileFilterOptions} mobile={true} />
                  </div>
                  
                  {/* Mobile Clear All Button */}
                  {activeFiltersCount > 0 && (
                    <div className="mt-8 pt-4 border-t border-gray-200">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          clearAllFilters();
                          setMobileFiltersOpen(false);
                        }}
                        className="w-full text-red-600 border-red-200 hover:bg-red-50"
                        data-testid="button-clear-filters-mobile"
                      >
                        <X className="w-4 h-4 mr-2" />
                        Effacer tous les filtres
                      </Button>
                    </div>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>

          {/* Quick Filters on Mobile */}
          {activeFiltersCount > 0 && (
            <div className="mt-3 flex items-center space-x-2 overflow-x-auto pb-2">
              {Object.entries(filters).filter(([_, value]) => value).map(([key, value]) => {
                const filter = filterOptions.find(f => f.id === key);
                return (
                  <div key={key} className="flex items-center space-x-1 bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap flex-shrink-0">
                    <span>{filter?.icon}</span>
                    <span className="max-w-[100px] truncate">{value}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-4 w-4 p-0 hover:bg-blue-200 ml-1"
                      onClick={() => handleFilterChange(key, filter?.defaultValue || '')}
                    >
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}