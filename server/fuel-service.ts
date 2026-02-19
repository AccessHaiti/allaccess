import * as fs from "fs";
import * as path from "path";
import { parse } from "csv-parse/sync";

interface FuelRecord {
  site: string;
  year: number;
  date: string;
  month: string;
  quantity: number;
  pricePerGallonHTG: number;
  amountHTG: number;
  receiptNumber: string;
  generatorCounter: string;
  supplier: string;
  yearMonth: string;
  exchangeRate: number;
  amountUSD: number;
  pricePerGallonUSD: number;
}

const MONTH_ORDER: Record<string, number> = {
  'janvier': 1, 'fevrier': 2, 'mars': 3, 'avril': 4,
  'mai': 5, 'juin': 6, 'juillet': 7, 'aout': 8,
  'septembre': 9, 'octobre': 10, 'novembre': 11, 'decembre': 12
};

function parseNumber(str: string): number {
  if (!str) return 0;
  const cleaned = str.replace(/[^0-9.\-]/g, '');
  return parseFloat(cleaned) || 0;
}

function normalizeSiteName(site: string): string {
  return site.trim()
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeSupplier(supplier: string): string {
  if (!supplier || !supplier.trim()) return 'Unknown';
  const s = supplier.trim().toLowerCase();
  if (s.includes('reserve') || s.includes('reseve')) return 'Reserve/Internal';
  if (s.includes('fager')) return 'FAGER';
  if (s.includes('milex') || s.includes('capital milex')) return 'MILEX';
  if (s.includes('dinasa')) return 'Dinasa';
  if (s.includes('omni')) return 'OMNI';
  if (s.includes('blanchard')) return 'Blanchard Multi Services';
  if (s.includes('stop over')) return 'Stop Over';
  if (s.includes('go station') || s.includes('pompe go')) return 'GO Station';
  if (s.includes('national')) return 'National PDP';
  if (s.includes('jfc')) return 'JFC';
  if (s.includes('site')) return 'Reserve/Internal';
  return supplier.trim();
}

class FuelService {
  private records: FuelRecord[] = [];
  private loaded = false;

  private loadData(): void {
    if (this.loaded) return;
    const csvPath = path.join(process.cwd(), 'attached_assets', 'Rapport_Annuel_Gestion_carburant_2021-2026_-_Sheet1_1771506705173.csv');
    const content = fs.readFileSync(csvPath, 'utf-8');
    const rows = parse(content, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    });

    this.records = rows.map((row: any) => ({
      site: normalizeSiteName(row['Site'] || ''),
      year: parseInt(row['Annee']) || 0,
      date: row['Date'] || '',
      month: (row['Mois'] || '').toLowerCase(),
      quantity: parseNumber(row['Qté'] || '0'),
      pricePerGallonHTG: parseNumber(row['Prix/Gallon HTG'] || '0'),
      amountHTG: parseNumber(row['Montant HTG'] || '0'),
      receiptNumber: row['Numero reçu'] || '',
      generatorCounter: row['Numero Compteur Gen 2'] || '',
      supplier: normalizeSupplier(row['Fournisseurs'] || ''),
      yearMonth: row['Year Month'] || '',
      exchangeRate: parseNumber(row['Exchange'] || '0'),
      amountUSD: parseNumber(row['Montant USD'] || '0'),
      pricePerGallonUSD: parseNumber(row['Prix/Gallon USD'] || '0'),
    })).filter((r: FuelRecord) => r.year > 0 && r.quantity > 0);

    this.loaded = true;
  }

  private getFilteredRecords(filters: { year?: number; site?: string; supplier?: string; month?: string }): FuelRecord[] {
    this.loadData();
    let records = this.records;
    if (filters.year) records = records.filter(r => r.year === filters.year);
    if (filters.site) records = records.filter(r => r.site === filters.site);
    if (filters.supplier) records = records.filter(r => r.supplier === filters.supplier);
    if (filters.month) {
      const fm = filters.month.toLowerCase();
      records = records.filter(r => r.month === fm);
    }
    return records;
  }

  getFilterOptions() {
    this.loadData();
    const sites = Array.from(new Set(this.records.map(r => r.site))).sort();
    const years = Array.from(new Set(this.records.map(r => r.year))).sort();
    const suppliers = Array.from(new Set(this.records.map(r => r.supplier))).filter(s => s !== 'Unknown').sort();
    const months = Object.keys(MONTH_ORDER).map(m => m.charAt(0).toUpperCase() + m.slice(1));
    return { sites, years, suppliers, months };
  }

  getSummary(filters: { year?: number; site?: string; supplier?: string; month?: string }) {
    const records = this.getFilteredRecords(filters);
    const totalGallons = records.reduce((s, r) => s + r.quantity, 0);
    const totalHTG = records.reduce((s, r) => s + r.amountHTG, 0);
    const totalUSD = records.reduce((s, r) => s + r.amountUSD, 0);
    const avgPriceHTG = records.length > 0 ? totalHTG / totalGallons : 0;
    const avgPriceUSD = records.length > 0 ? totalUSD / totalGallons : 0;
    const uniqueSites = new Set(records.map(r => r.site)).size;
    const totalPurchases = records.length;

    return {
      totalGallons: Math.round(totalGallons * 100) / 100,
      totalHTG: Math.round(totalHTG * 100) / 100,
      totalUSD: Math.round(totalUSD * 100) / 100,
      avgPricePerGallonHTG: Math.round(avgPriceHTG * 100) / 100,
      avgPricePerGallonUSD: Math.round(avgPriceUSD * 100) / 100,
      uniqueSites,
      totalPurchases,
    };
  }

  getMonthlyTrend(filters: { year?: number; site?: string; supplier?: string }) {
    const records = this.getFilteredRecords(filters);
    const byMonth = new Map<string, { gallons: number; amountUSD: number; amountHTG: number; count: number }>();

    for (const r of records) {
      const monthNum = MONTH_ORDER[r.month] || 0;
      if (monthNum === 0) continue;
      const key = `${r.year}-${String(monthNum).padStart(2, '0')}`;
      const existing = byMonth.get(key) || { gallons: 0, amountUSD: 0, amountHTG: 0, count: 0 };
      existing.gallons += r.quantity;
      existing.amountUSD += r.amountUSD;
      existing.amountHTG += r.amountHTG;
      existing.count += 1;
      byMonth.set(key, existing);
    }

    return Array.from(byMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, data]) => ({
        month,
        gallons: Math.round(data.gallons),
        amountUSD: Math.round(data.amountUSD),
        amountHTG: Math.round(data.amountHTG),
        purchases: data.count,
        avgPriceUSD: data.gallons > 0 ? Math.round((data.amountUSD / data.gallons) * 100) / 100 : 0,
      }));
  }

  getYearlyComparison() {
    this.loadData();
    const byYear = new Map<number, { gallons: number; amountUSD: number; amountHTG: number; purchases: number; sites: Set<string> }>();

    for (const r of this.records) {
      const existing = byYear.get(r.year) || { gallons: 0, amountUSD: 0, amountHTG: 0, purchases: 0, sites: new Set<string>() };
      existing.gallons += r.quantity;
      existing.amountUSD += r.amountUSD;
      existing.amountHTG += r.amountHTG;
      existing.purchases += 1;
      existing.sites.add(r.site);
      byYear.set(r.year, existing);
    }

    return Array.from(byYear.entries())
      .sort(([a], [b]) => a - b)
      .map(([year, data]) => ({
        year,
        gallons: Math.round(data.gallons),
        amountUSD: Math.round(data.amountUSD),
        amountHTG: Math.round(data.amountHTG),
        purchases: data.purchases,
        sites: data.sites.size,
        avgPriceUSD: data.gallons > 0 ? Math.round((data.amountUSD / data.gallons) * 100) / 100 : 0,
      }));
  }

  getTopSites(filters: { year?: number; supplier?: string }, limit = 15) {
    const records = this.getFilteredRecords(filters);
    const bySite = new Map<string, { gallons: number; amountUSD: number; amountHTG: number; purchases: number }>();

    for (const r of records) {
      const existing = bySite.get(r.site) || { gallons: 0, amountUSD: 0, amountHTG: 0, purchases: 0 };
      existing.gallons += r.quantity;
      existing.amountUSD += r.amountUSD;
      existing.amountHTG += r.amountHTG;
      existing.purchases += 1;
      bySite.set(r.site, existing);
    }

    return Array.from(bySite.entries())
      .map(([site, data]) => ({
        site,
        gallons: Math.round(data.gallons),
        amountUSD: Math.round(data.amountUSD),
        amountHTG: Math.round(data.amountHTG),
        purchases: data.purchases,
      }))
      .sort((a, b) => b.gallons - a.gallons)
      .slice(0, limit);
  }

  getSupplierBreakdown(filters: { year?: number; site?: string }) {
    const records = this.getFilteredRecords(filters);
    const bySupplier = new Map<string, { gallons: number; amountUSD: number; amountHTG: number; purchases: number }>();

    for (const r of records) {
      const existing = bySupplier.get(r.supplier) || { gallons: 0, amountUSD: 0, amountHTG: 0, purchases: 0 };
      existing.gallons += r.quantity;
      existing.amountUSD += r.amountUSD;
      existing.amountHTG += r.amountHTG;
      existing.purchases += 1;
      bySupplier.set(r.supplier, existing);
    }

    return Array.from(bySupplier.entries())
      .map(([supplier, data]) => ({
        supplier,
        gallons: Math.round(data.gallons),
        amountUSD: Math.round(data.amountUSD),
        amountHTG: Math.round(data.amountHTG),
        purchases: data.purchases,
        pctGallons: 0,
      }))
      .sort((a, b) => b.gallons - a.gallons)
      .map((item, _, arr) => {
        const total = arr.reduce((s, x) => s + x.gallons, 0);
        return { ...item, pctGallons: total > 0 ? Math.round((item.gallons / total) * 1000) / 10 : 0 };
      });
  }

  getPriceTrend(filters: { site?: string }) {
    this.loadData();
    let records = this.records;
    if (filters.site) records = records.filter(r => r.site === filters.site);

    const byMonth = new Map<string, { totalUSD: number; totalGallons: number; totalHTG: number }>();

    for (const r of records) {
      const monthNum = MONTH_ORDER[r.month] || 0;
      if (monthNum === 0) continue;
      const key = `${r.year}-${String(monthNum).padStart(2, '0')}`;
      const existing = byMonth.get(key) || { totalUSD: 0, totalGallons: 0, totalHTG: 0 };
      existing.totalUSD += r.amountUSD;
      existing.totalGallons += r.quantity;
      existing.totalHTG += r.amountHTG;
      byMonth.set(key, existing);
    }

    return Array.from(byMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, data]) => ({
        month,
        avgPriceUSD: data.totalGallons > 0 ? Math.round((data.totalUSD / data.totalGallons) * 100) / 100 : 0,
        avgPriceHTG: data.totalGallons > 0 ? Math.round((data.totalHTG / data.totalGallons) * 100) / 100 : 0,
      }));
  }

  getDetailedRecords(filters: { year?: number; site?: string; supplier?: string; month?: string }, page = 1, pageSize = 50) {
    const records = this.getFilteredRecords(filters);
    const sorted = records.sort((a, b) => {
      if (a.year !== b.year) return b.year - a.year;
      const mA = MONTH_ORDER[a.month] || 0;
      const mB = MONTH_ORDER[b.month] || 0;
      return mB - mA;
    });
    const total = sorted.length;
    const totalPages = Math.ceil(total / pageSize);
    const start = (page - 1) * pageSize;
    const data = sorted.slice(start, start + pageSize).map(r => ({
      site: r.site,
      date: r.date,
      year: r.year,
      month: r.month.charAt(0).toUpperCase() + r.month.slice(1),
      quantity: r.quantity,
      pricePerGallonHTG: r.pricePerGallonHTG,
      amountHTG: r.amountHTG,
      amountUSD: r.amountUSD,
      pricePerGallonUSD: r.pricePerGallonUSD,
      supplier: r.supplier,
      receiptNumber: r.receiptNumber,
    }));

    return { data, total, page, pageSize, totalPages };
  }
}

export const fuelService = new FuelService();
