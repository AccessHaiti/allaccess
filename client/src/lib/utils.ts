import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2
  }).format(value);
}

export function formatActiveFilters(filters: any): string {
  if (!filters) return '';
  
  const filterLabels: string[] = [];
  
  if (filters.ville) {
    filterLabels.push(`City: ${filters.ville}`);
  }
  
  if (filters.departement) {
    filterLabels.push(`Department: ${filters.departement}`);
  }
  
  if (filters.vendeur) {
    filterLabels.push(`Vendor: ${filters.vendeur}`);
  }
  
  if (filters.plan) {
    filterLabels.push(`Plan: ${filters.plan}`);
  }
  
  if (filters.periode && filters.periode !== 'All time') {
    filterLabels.push(`Period: ${filters.periode}`);
  }
  
  return filterLabels.length > 0 ? filterLabels.join(' • ') : '';
}
