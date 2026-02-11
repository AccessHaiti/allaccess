import fs from 'fs';
import path from 'path';

interface SiteMaster {
  site: string;
  ville: string;
  department: string;
  lat: number;
  long: number;
  accessibility: string;
}

interface OutageEvent {
  id: string;
  eventDate: Date;
  problemType: string;
  comments: string;
  downDate: Date;
  upDate: Date;
  outageHours: number;
  subType: string;
  equipment: string;
  type: string;
  department: string;
  ville: string;
}

export interface OutageFilters {
  dateFrom?: string;
  dateTo?: string;
  department?: string;
  city?: string;
  site?: string;
}

interface MonthlyOutageStats {
  month: string;
  totalIncidents: number;
  totalDowntimeHours: number;
  avgDurationHours: number;
  uniqueSitesAffected: number;
  byProblemType: Record<string, number>;
}

interface DepartmentOutageStats {
  department: string;
  totalIncidents: number;
  totalDowntimeHours: number;
  avgDurationHours: number;
  uniqueSites: number;
  sitesCount: number;
}

export class OutageService {
  private sites: SiteMaster[] = [];
  private outages: OutageEvent[] = [];
  private siteMap: Map<string, SiteMaster> = new Map();
  private loaded = false;

  private buildEquipmentToSiteMap(): Map<string, SiteMaster> {
    const map = new Map<string, SiteMaster>();
    for (const site of this.sites) {
      map.set(site.site, site);
      map.set(site.site.toLowerCase(), site);
    }
    const aliases: Record<string, string> = {
      '4_chemins': '4_Chemins',
      'canape_vert': 'Canape_Vert',
      'cap_provost': 'Cap_Provost',
      'carrefour_sc': 'Carrefour_Sacre_Coeur',
      'champs_de_mars': 'Champ_de_Mars',
      'champs_de_Mars': 'Champ_de_Mars',
      'esih': 'ESIH',
      'base_pv': 'Base_PV',
      'Base_Pv': 'Base_PV',
      'frere_odile': 'Freres_Odile_Cayes',
      'hainet_hq': 'SC_Hainet',
      'Hainet_HQ': 'SC_Hainet',
      'hinche_cv': 'Hinche',
      'Hinche_CV': 'Hinche',
      'hinche_htl': 'Hinche_Haitel',
      'Hinche_HTL': 'Hinche_Haitel',
      'monjoly': 'Mont_Joli',
      'Monjoly': 'Mont_Joli',
      'Delmas 40B': 'Delmas_40B',
    };
    for (const [alias, siteName] of Object.entries(aliases)) {
      const site = map.get(siteName) || map.get(siteName.toLowerCase());
      if (site) {
        map.set(alias, site);
        map.set(alias.toLowerCase(), site);
      }
    }
    return map;
  }

  private parseDuration(durationStr: string): number {
    if (!durationStr) return 0;
    const parts = durationStr.split(':');
    if (parts.length >= 2) {
      const hours = parseInt(parts[0]) || 0;
      const minutes = parseInt(parts[1]) || 0;
      return hours + minutes / 60;
    }
    return 0;
  }

  private parseDate(dateStr: string): Date | null {
    if (!dateStr) return null;
    const parts = dateStr.split('-');
    if (parts.length !== 3) return null;
    const day = parseInt(parts[0]);
    const monthStr = parts[1];
    const yearStr = parts[2];
    const monthMap: Record<string, number> = {
      'Jan': 0, 'Feb': 1, 'Mar': 2, 'Apr': 3, 'May': 4, 'Jun': 5,
      'Jul': 6, 'Aug': 7, 'Sep': 8, 'Oct': 9, 'Nov': 10, 'Dec': 11
    };
    const month = monthMap[monthStr];
    if (month === undefined) return null;
    let year = parseInt(yearStr);
    if (year < 100) year += 2000;
    return new Date(year, month, day);
  }

  private normalizeDepartment(dept: string): string {
    const map: Record<string, string> = {
      'OUEST': 'Ouest',
      'NORD': 'Nord',
      'SUD': 'Sud',
      'ARTIBONITE': 'Artibonite',
      'CENTRE': 'Centre',
      'SUD_EAST': 'Sud-Est',
      'SUD_EST': 'Sud-Est',
      'NORD_EST': 'Nord-Est',
      'NORD_OUEST': 'Nord-Ouest',
      "NORD-D'OUEST": 'Nord-Ouest',
      'GRANDE_ANSE': "Grand'Anse",
      'NIPPES': 'Nippes',
    };
    return map[dept] || dept;
  }

  private applyFilters(outages: OutageEvent[], filters: OutageFilters): OutageEvent[] {
    let result = outages;
    if (filters.dateFrom) {
      const from = new Date(filters.dateFrom);
      result = result.filter(o => o.eventDate >= from);
    }
    if (filters.dateTo) {
      const to = new Date(filters.dateTo);
      to.setHours(23, 59, 59, 999);
      result = result.filter(o => o.eventDate <= to);
    }
    if (filters.department) {
      result = result.filter(o => o.department === filters.department);
    }
    if (filters.city) {
      result = result.filter(o => o.ville === filters.city);
    }
    if (filters.site) {
      result = result.filter(o => o.equipment === filters.site);
    }
    return result;
  }

  getFilterOptions() {
    this.loadData();
    const departments = new Set<string>();
    const citiesByDept: Record<string, Set<string>> = {};
    const sitesByDept: Record<string, Set<string>> = {};
    const sitesByCity: Record<string, Set<string>> = {};

    for (const s of this.sites) {
      const dept = this.normalizeDepartment(s.department);
      if (dept && dept !== 'Inconnu') {
        departments.add(dept);
        if (!citiesByDept[dept]) citiesByDept[dept] = new Set();
        if (s.ville) citiesByDept[dept].add(s.ville);
        if (!sitesByDept[dept]) sitesByDept[dept] = new Set();
        if (s.site) sitesByDept[dept].add(s.site);
        if (s.ville) {
          if (!sitesByCity[s.ville]) sitesByCity[s.ville] = new Set();
          if (s.site) sitesByCity[s.ville].add(s.site);
        }
      }
    }

    for (const o of this.outages) {
      if (o.department && o.department !== 'Inconnu') departments.add(o.department);
    }

    const allCities = new Set<string>();
    const allSites = new Set<string>();
    for (const o of this.outages) {
      if (o.ville) allCities.add(o.ville);
      if (o.equipment) allSites.add(o.equipment);
    }

    const citiesByDeptResult: Record<string, string[]> = {};
    for (const [dept, cities] of Object.entries(citiesByDept)) {
      citiesByDeptResult[dept] = Array.from(cities).sort();
    }

    const sitesByDeptResult: Record<string, string[]> = {};
    for (const [dept, sites] of Object.entries(sitesByDept)) {
      sitesByDeptResult[dept] = Array.from(sites).sort();
    }

    const sitesByCityResult: Record<string, string[]> = {};
    for (const [city, sites] of Object.entries(sitesByCity)) {
      sitesByCityResult[city] = Array.from(sites).sort();
    }

    const dates = this.outages.map(o => o.eventDate).sort((a, b) => a.getTime() - b.getTime());
    return {
      departments: Array.from(departments).sort(),
      cities: Array.from(allCities).sort(),
      sites: Array.from(allSites).sort(),
      citiesByDept: citiesByDeptResult,
      sitesByDept: sitesByDeptResult,
      sitesByCity: sitesByCityResult,
      dateRange: {
        min: dates.length > 0 ? dates[0].toISOString().split('T')[0] : '',
        max: dates.length > 0 ? dates[dates.length - 1].toISOString().split('T')[0] : '',
      },
    };
  }

  loadData() {
    if (this.loaded) return;
    try {
      const siteCsv = fs.readFileSync(path.join(process.cwd(), 'attached_assets/SITE_MASTER_-_Sheet1_1770820632319.csv'), 'utf-8');
      const siteLines = siteCsv.split('\n').filter(l => l.trim());
      const siteHeaders = siteLines[0].split(',');
      this.sites = siteLines.slice(1).map(line => {
        const cols = line.split(',');
        return {
          site: cols[0]?.trim() || '',
          ville: cols[1]?.trim() || '',
          department: cols[2]?.trim() || '',
          lat: parseFloat(cols[3]) || 0,
          long: parseFloat(cols[4]) || 0,
          accessibility: cols[cols.length - 1]?.trim() || '',
        };
      }).filter(s => s.site);

      this.siteMap = this.buildEquipmentToSiteMap();

      const outageCsv = fs.readFileSync(path.join(process.cwd(), 'attached_assets/NOC_MOD_-_PythonData_1770820632321.csv'), 'utf-8');
      const outageLines = outageCsv.split('\n').filter(l => l.trim());

      const seenIds = new Set<string>();
      const outageMap = new Map<string, OutageEvent>();

      for (let i = 1; i < outageLines.length; i++) {
        const line = outageLines[i];
        const cols = this.parseCSVLine(line);
        if (cols.length < 18) continue;

        const id = cols[0]?.trim();
        const equipment = cols[16]?.trim() || '';
        const eventDate = this.parseDate(cols[1]?.trim());
        const downDate = this.parseDate(cols[4]?.trim());
        const upDate = this.parseDate(cols[6]?.trim());

        if (!eventDate || !id) continue;

        if (outageMap.has(id)) continue;

        const site = this.siteMap.get(equipment) || this.siteMap.get(equipment.toLowerCase());
        const department = site ? this.normalizeDepartment(site.department) : 'Inconnu';
        const ville = site ? site.ville : '';

        const durationStr = cols[8]?.trim() || '';
        const outageHours = this.parseDuration(durationStr);

        outageMap.set(id, {
          id,
          eventDate,
          problemType: cols[2]?.trim() || '',
          comments: cols[3]?.trim() || '',
          downDate: downDate || eventDate,
          upDate: upDate || eventDate,
          outageHours,
          subType: cols[15]?.trim() || '',
          equipment,
          type: cols[17]?.trim() || '',
          department,
          ville,
        });
      }

      this.outages = Array.from(outageMap.values());
      this.loaded = true;
      console.log(`✅ Outage service loaded: ${this.sites.length} sites, ${this.outages.length} unique outage events`);
    } catch (error) {
      console.error('Failed to load outage data:', error);
    }
  }

  private parseCSVLine(line: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        result.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
    result.push(current);
    return result;
  }

  getMonthlyOutageStats(filters: OutageFilters = {}): MonthlyOutageStats[] {
    this.loadData();
    const filtered = this.applyFilters(this.outages, filters);
    const monthly = new Map<string, { incidents: Set<string>; hours: number; sites: Set<string>; byType: Record<string, number> }>();

    for (const o of filtered) {
      const month = `${o.eventDate.getFullYear()}-${String(o.eventDate.getMonth() + 1).padStart(2, '0')}`;
      if (!monthly.has(month)) {
        monthly.set(month, { incidents: new Set(), hours: 0, sites: new Set(), byType: {} });
      }
      const m = monthly.get(month)!;
      m.incidents.add(o.id);
      m.hours += o.outageHours;
      m.sites.add(o.equipment);
      m.byType[o.problemType] = (m.byType[o.problemType] || 0) + 1;
    }

    return Array.from(monthly.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, data]) => ({
        month,
        totalIncidents: data.incidents.size,
        totalDowntimeHours: Math.round(data.hours * 10) / 10,
        avgDurationHours: Math.round((data.hours / data.incidents.size) * 10) / 10,
        uniqueSitesAffected: data.sites.size,
        byProblemType: data.byType,
      }));
  }

  getDepartmentOutageStats(filters: OutageFilters = {}): DepartmentOutageStats[] {
    this.loadData();
    const filtered = this.applyFilters(this.outages, filters);
    const deptStats = new Map<string, { incidents: number; hours: number; sites: Set<string> }>();
    const deptSiteCounts = new Map<string, number>();

    for (const site of this.sites) {
      const dept = this.normalizeDepartment(site.department);
      deptSiteCounts.set(dept, (deptSiteCounts.get(dept) || 0) + 1);
    }

    for (const o of filtered) {
      if (o.department === 'Inconnu') continue;
      if (!deptStats.has(o.department)) {
        deptStats.set(o.department, { incidents: 0, hours: 0, sites: new Set() });
      }
      const d = deptStats.get(o.department)!;
      d.incidents++;
      d.hours += o.outageHours;
      d.sites.add(o.equipment);
    }

    return Array.from(deptStats.entries())
      .sort((a, b) => b[1].incidents - a[1].incidents)
      .map(([department, data]) => ({
        department,
        totalIncidents: data.incidents,
        totalDowntimeHours: Math.round(data.hours * 10) / 10,
        avgDurationHours: data.incidents > 0 ? Math.round((data.hours / data.incidents) * 10) / 10 : 0,
        uniqueSites: data.sites.size,
        sitesCount: deptSiteCounts.get(department) || 0,
      }));
  }

  getMonthlyOutageByDepartment(filters: OutageFilters = {}): Array<{ month: string; department: string; incidents: number; downtimeHours: number }> {
    this.loadData();
    const filtered = this.applyFilters(this.outages, filters);
    const data = new Map<string, { incidents: Set<string>; hours: number }>();

    for (const o of filtered) {
      if (o.department === 'Inconnu') continue;
      const month = `${o.eventDate.getFullYear()}-${String(o.eventDate.getMonth() + 1).padStart(2, '0')}`;
      const key = `${month}|${o.department}`;
      if (!data.has(key)) {
        data.set(key, { incidents: new Set(), hours: 0 });
      }
      const d = data.get(key)!;
      d.incidents.add(o.id);
      d.hours += o.outageHours;
    }

    return Array.from(data.entries())
      .map(([key, val]) => {
        const [month, department] = key.split('|');
        return {
          month,
          department,
          incidents: val.incidents.size,
          downtimeHours: Math.round(val.hours * 10) / 10,
        };
      })
      .sort((a, b) => a.month.localeCompare(b.month) || a.department.localeCompare(b.department));
  }

  getOutageSummary(filters: OutageFilters = {}) {
    this.loadData();
    const filtered = this.applyFilters(this.outages, filters);
    const totalEvents = filtered.length;
    const totalHours = filtered.reduce((sum, o) => sum + o.outageHours, 0);
    const uniqueSites = new Set(filtered.map(o => o.equipment)).size;
    const problemTypes = new Map<string, number>();
    for (const o of filtered) {
      const pt = o.problemType || 'N/A';
      problemTypes.set(pt, (problemTypes.get(pt) || 0) + 1);
    }
    const dateRange = {
      from: filtered.length > 0 ? filtered.reduce((min, o) => o.eventDate < min ? o.eventDate : min, filtered[0].eventDate) : null,
      to: filtered.length > 0 ? filtered.reduce((max, o) => o.eventDate > max ? o.eventDate : max, filtered[0].eventDate) : null,
    };

    return {
      totalEvents,
      totalDowntimeHours: Math.round(totalHours),
      avgDurationHours: Math.round((totalHours / totalEvents) * 10) / 10,
      uniqueSitesAffected: uniqueSites,
      totalSites: this.sites.length,
      dateRange: {
        from: dateRange.from?.toISOString().split('T')[0] || '',
        to: dateRange.to?.toISOString().split('T')[0] || '',
      },
      problemTypes: Array.from(problemTypes.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([type, count]) => ({ type, count, pct: Math.round((count / totalEvents) * 1000) / 10 })),
    };
  }

  getTopOutageSites(limit = 15, filters: OutageFilters = {}): Array<{ site: string; department: string; ville: string; incidents: number; totalHours: number; avgHours: number }> {
    this.loadData();
    const filtered = this.applyFilters(this.outages, filters);
    const siteStats = new Map<string, { dept: string; ville: string; incidents: number; hours: number }>();

    for (const o of filtered) {
      if (!siteStats.has(o.equipment)) {
        siteStats.set(o.equipment, { dept: o.department, ville: o.ville, incidents: 0, hours: 0 });
      }
      const s = siteStats.get(o.equipment)!;
      s.incidents++;
      s.hours += o.outageHours;
    }

    return Array.from(siteStats.entries())
      .sort((a, b) => b[1].incidents - a[1].incidents)
      .slice(0, limit)
      .map(([site, data]) => ({
        site,
        department: data.dept,
        ville: data.ville,
        incidents: data.incidents,
        totalHours: Math.round(data.hours * 10) / 10,
        avgHours: data.incidents > 0 ? Math.round((data.hours / data.incidents) * 10) / 10 : 0,
      }));
  }
}
