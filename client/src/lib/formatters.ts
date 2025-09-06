export function formatCurrency(value: number, abbreviated = false): string {
  if (abbreviated && value >= 1000000) {
    return `${(value / 1000000).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} M$`;
  } else if (abbreviated && value >= 1000) {
    return `${(value / 1000).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} K$`;
  }
  
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: value < 100 ? 2 : 0,
  }).format(value);
}

export function formatNumber(value: number, abbreviated = false): string {
  if (abbreviated && value >= 1000000) {
    return `${(value / 1000000).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} M`;
  } else if (abbreviated && value >= 1000) {
    return `${(value / 1000).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} K`;
  }
  
  return new Intl.NumberFormat("fr-FR").format(value);
}

export function formatPercentage(value: number, decimals = 1): string {
  return `${value.toLocaleString('fr-FR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })} %`;
}

export function formatDate(date: string | Date): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("fr-FR", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}