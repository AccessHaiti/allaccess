import { type User, type InsertUser, type AnalyticsMetrics, type MonthlyTrend, type GeographicalData, type Entity } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  getCompleteMetrics(entity: Entity, filters?: any): Promise<AnalyticsMetrics>;
  getMonthlyTrends(entity: Entity, filters?: any): Promise<MonthlyTrend[]>;
  getGeographicalData(entity: Entity, filters?: any): Promise<GeographicalData[]>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;

  constructor() {
    this.users = new Map();
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async getCompleteMetrics(entity: Entity, filters?: any): Promise<AnalyticsMetrics> {
    // Simulate different metrics for different entities
    const baseMetrics = {
      alez: {
        totalTransactions: 123348,
        totalRevenue: 2847392,
        uniqueCustomers: 45267,
        arpu: 62.89,
        totalVendors: 8,
        totalServicePlans: 23,
        totalCities: 47,
        totalDepartments: 10,
      },
      hainet: {
        totalTransactions: 8542,
        totalRevenue: 185634,
        uniqueCustomers: 3421,
        arpu: 54.23,
        totalVendors: 3,
        totalServicePlans: 12,
        totalCities: 15,
        totalDepartments: 4,
      },
      telehaiti: {
        totalTransactions: 12567,
        totalRevenue: 287456,
        uniqueCustomers: 5890,
        arpu: 48.79,
        totalVendors: 5,
        totalServicePlans: 18,
        totalCities: 23,
        totalDepartments: 6,
      },
    };

    return baseMetrics[entity];
  }

  async getMonthlyTrends(entity: Entity, filters?: any): Promise<MonthlyTrend[]> {
    const baseTrends = {
      alez: [
        { month: "2023-07", transactions: 8420, revenue: 289450, uniqueCustomers: 3245, avgTransaction: 34.38 },
        { month: "2023-08", transactions: 9150, revenue: 315680, uniqueCustomers: 3521, avgTransaction: 34.51 },
        { month: "2023-09", transactions: 8890, revenue: 306720, uniqueCustomers: 3389, avgTransaction: 34.50 },
        { month: "2023-10", transactions: 9420, revenue: 325890, uniqueCustomers: 3687, avgTransaction: 34.59 },
        { month: "2023-11", transactions: 10150, revenue: 351200, uniqueCustomers: 4012, avgTransaction: 34.61 },
        { month: "2023-12", transactions: 11200, revenue: 387400, uniqueCustomers: 4234, avgTransaction: 34.59 },
        { month: "2024-01", transactions: 12340, revenue: 423850, uniqueCustomers: 4567, avgTransaction: 34.36 },
      ],
      hainet: [
        { month: "2023-07", transactions: 567, revenue: 19234, uniqueCustomers: 234, avgTransaction: 33.92 },
        { month: "2023-08", transactions: 623, revenue: 21456, uniqueCustomers: 267, avgTransaction: 34.44 },
        { month: "2023-09", transactions: 598, revenue: 20567, uniqueCustomers: 251, avgTransaction: 34.39 },
        { month: "2023-10", transactions: 634, revenue: 21890, uniqueCustomers: 278, avgTransaction: 34.53 },
        { month: "2023-11", transactions: 687, revenue: 23674, uniqueCustomers: 301, avgTransaction: 34.47 },
        { month: "2023-12", transactions: 756, revenue: 26123, uniqueCustomers: 324, avgTransaction: 34.57 },
        { month: "2024-01", transactions: 823, revenue: 28456, uniqueCustomers: 356, avgTransaction: 34.58 },
      ],
      telehaiti: [
        { month: "2023-07", transactions: 1234, revenue: 42567, uniqueCustomers: 456, avgTransaction: 34.51 },
        { month: "2023-08", transactions: 1356, revenue: 46789, uniqueCustomers: 523, avgTransaction: 34.51 },
        { month: "2023-09", transactions: 1298, revenue: 44823, uniqueCustomers: 498, avgTransaction: 34.53 },
        { month: "2023-10", transactions: 1423, revenue: 49156, uniqueCustomers: 567, avgTransaction: 34.54 },
        { month: "2023-11", transactions: 1567, revenue: 54123, uniqueCustomers: 634, avgTransaction: 34.52 },
        { month: "2023-12", transactions: 1689, revenue: 58234, uniqueCustomers: 689, avgTransaction: 34.48 },
        { month: "2024-01", transactions: 1834, revenue: 63278, uniqueCustomers: 756, avgTransaction: 34.50 },
      ],
    };

    return baseTrends[entity];
  }

  async getGeographicalData(entity: Entity, filters?: any): Promise<GeographicalData[]> {
    const baseGeoData = {
      alez: [
        { city: "Port-au-Prince", department: "Ouest", transactions: 24567, revenue: 847392, uniqueCustomers: 8934, avgTransaction: 34.51, vendorCount: 5 },
        { city: "Cap-Haïtien", department: "Nord", transactions: 18234, revenue: 623847, uniqueCustomers: 6789, avgTransaction: 34.22, vendorCount: 3 },
        { city: "Gonaïves", department: "Artibonite", transactions: 12891, revenue: 445672, uniqueCustomers: 4567, avgTransaction: 34.58, vendorCount: 4 },
        { city: "Les Cayes", department: "Sud", transactions: 9456, revenue: 324189, uniqueCustomers: 3456, avgTransaction: 34.29, vendorCount: 2 },
        { city: "Jacmel", department: "Sud-Est", transactions: 7823, revenue: 267945, uniqueCustomers: 2789, avgTransaction: 34.26, vendorCount: 3 },
        { city: "Fort-Liberté", department: "Nord-Est", transactions: 5634, revenue: 198234, uniqueCustomers: 2145, avgTransaction: 35.19, vendorCount: 2 },
        { city: "Hinche", department: "Centre", transactions: 4567, revenue: 156789, uniqueCustomers: 1678, avgTransaction: 34.34, vendorCount: 2 },
      ],
      hainet: [
        { city: "Port-au-Prince", department: "Ouest", transactions: 2145, revenue: 73456, uniqueCustomers: 789, avgTransaction: 34.25, vendorCount: 2 },
        { city: "Cap-Haïtien", department: "Nord", transactions: 1567, revenue: 53789, uniqueCustomers: 567, avgTransaction: 34.32, vendorCount: 1 },
        { city: "Gonaïves", department: "Artibonite", transactions: 1234, revenue: 42345, uniqueCustomers: 456, avgTransaction: 34.31, vendorCount: 1 },
        { city: "Les Cayes", department: "Sud", transactions: 987, revenue: 33876, uniqueCustomers: 345, avgTransaction: 34.33, vendorCount: 1 },
      ],
      telehaiti: [
        { city: "Port-au-Prince", department: "Ouest", transactions: 3456, revenue: 118967, uniqueCustomers: 1234, avgTransaction: 34.42, vendorCount: 3 },
        { city: "Cap-Haïtien", department: "Nord", transactions: 2789, revenue: 95674, uniqueCustomers: 987, avgTransaction: 34.31, vendorCount: 2 },
        { city: "Gonaïves", department: "Artibonite", transactions: 2134, revenue: 73256, uniqueCustomers: 789, avgTransaction: 34.33, vendorCount: 2 },
        { city: "Les Cayes", department: "Sud", transactions: 1678, revenue: 57489, uniqueCustomers: 634, avgTransaction: 34.26, vendorCount: 1 },
        { city: "Jacmel", department: "Sud-Est", transactions: 1456, revenue: 49876, uniqueCustomers: 567, avgTransaction: 34.24, vendorCount: 1 },
      ],
    };

    return baseGeoData[entity];
  }
}

// Create storage instance - will be switched to BigQuery when credentials are available
export let storage: IStorage = new MemStorage();

// Function to switch to BigQuery storage
export async function switchToBigQuery() {
  try {
    const { BigQueryStorage } = await import('./bigquery-storage');
    storage = new BigQueryStorage();
    console.log('✅ Switched to BigQuery storage');
    return true;
  } catch (error) {
    console.error('❌ Failed to switch to BigQuery storage:', error);
    return false;
  }
}
