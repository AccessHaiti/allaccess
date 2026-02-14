import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { MessageSquare, BarChart3, Save, Send, Loader2, Play, Trash2, Edit2, Bot, User, Download, RefreshCw, Table, Copy } from "lucide-react";
import { formatNumber, formatCurrency } from "@/lib/utils";
import type { SavedQuery } from "@shared/schema";
import { Link } from "wouter";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from "recharts";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  queryResult?: any;
}

interface ReportConfig {
  entity: string;
  metrics: string[];
  dimensions: string[];
  filters: Record<string, string>;
  period: string;
}

function exportToCSV(data: any, filename: string) {
  let csvContent = "";

  if (data.metrics) {
    csvContent += "Metric,Value\n";
    Object.entries(data.metrics).forEach(([key, value]) => {
      if (value != null) {
        csvContent += `${key},${value}\n`;
      }
    });
    csvContent += "\n";
  }

  if (data.trends && Array.isArray(data.trends) && data.trends.length > 0) {
    const trendKeys = Object.keys(data.trends[0]);
    csvContent += trendKeys.join(",") + "\n";
    data.trends.forEach((row: any) => {
      csvContent += trendKeys.map(k => row[k] ?? "").join(",") + "\n";
    });
    csvContent += "\n";
  }

  if (data.geographical && Array.isArray(data.geographical) && data.geographical.length > 0) {
    const geoKeys = Object.keys(data.geographical[0]);
    csvContent += geoKeys.join(",") + "\n";
    data.geographical.forEach((row: any) => {
      csvContent += geoKeys.map(k => row[k] ?? "").join(",") + "\n";
    });
    csvContent += "\n";
  }

  if (data.byEntity && Array.isArray(data.byEntity) && data.byEntity.length > 0) {
    const entityKeys = Object.keys(data.byEntity[0]);
    csvContent += entityKeys.join(",") + "\n";
    data.byEntity.forEach((row: any) => {
      csvContent += entityKeys.map(k => row[k] ?? "").join(",") + "\n";
    });
  }

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${filename}_${new Date().toISOString().split('T')[0]}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

export default function QueryCenter() {
  const [activeTab, setActiveTab] = useState("chat");

  return (
    <div className="min-h-screen page-gradient">
      <header className="glass-nav sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <Link href="/">
                <span className="text-lg sm:text-xl font-bold tracking-tight cursor-pointer text-foreground hover:text-primary">
                  HTV Group Analytics
                </span>
              </Link>
              <span className="text-muted-foreground text-sm hidden md:inline">/ Query Center</span>
            </div>
            <div className="flex items-center space-x-2">
              <Link href="/">
                <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground hover:bg-accent">
                  Back to Dashboard
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </header>
      
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-foreground">Query Center</h1>
          <p className="text-muted-foreground mt-1">Explore your data with AI assistance, build visual reports, and save your queries</p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3 mb-6">
            <TabsTrigger value="chat" className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              <span className="hidden sm:inline">AI Chat</span>
            </TabsTrigger>
            <TabsTrigger value="builder" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              <span className="hidden sm:inline">Report Builder</span>
            </TabsTrigger>
            <TabsTrigger value="saved" className="flex items-center gap-2">
              <Save className="h-4 w-4" />
              <span className="hidden sm:inline">Saved Queries</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="chat">
            <AIChat />
          </TabsContent>

          <TabsContent value="builder">
            <ReportBuilder />
          </TabsContent>

          <TabsContent value="saved">
            <SavedQueries />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

function AIChat() {
  const { toast } = useToast();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content: "Hello! I'm your analytics assistant. Ask me anything about your HTV Group data:\n\n• Revenue & billing trends (MRR, ARPU)\n• Subscriber metrics by entity (AH, HN, TH)\n• Geographic performance by department/city\n• Churn analysis and customer lifecycle\n• Year-over-year comparisons\n\nTry: \"What is the current MRR by entity?\" or \"Show me subscriber trends for 2025\""
    }
  ]);
  const [input, setInput] = useState("");

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const chatMutation = useMutation({
    mutationFn: async (userMessages: ChatMessage[]) => {
      const response = await apiRequest("POST", "/api/query-center/chat", { messages: userMessages });
      return response.json();
    },
    onSuccess: (data) => {
      setMessages(prev => [...prev, { role: "assistant", content: data.response, queryResult: data.result }]);
    },
    onError: (error: any) => {
      setMessages(prev => [...prev, { role: "assistant", content: `Sorry, I encountered an error: ${error.message || "Please try again."}` }]);
    }
  });

  const handleSend = () => {
    if (!input.trim()) return;
    const userMessage: ChatMessage = { role: "user", content: input };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput("");
    chatMutation.mutate(newMessages.map(m => ({ role: m.role, content: m.content })));
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <Card className="h-[650px] flex flex-col">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2">
          <Bot className="h-5 w-5 text-primary" />
          Analytics Assistant
        </CardTitle>
        <CardDescription>Ask questions about your data in natural language — I'll fetch real results from BigQuery</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col overflow-hidden">
        <div ref={scrollRef} className="flex-1 overflow-y-auto pr-2 mb-4">
          <div className="space-y-4">
            {messages.map((message, index) => (
              <div key={index} className={`flex gap-3 ${message.role === "user" ? "justify-end" : ""}`}>
                {message.role === "assistant" && (
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Bot className="h-4 w-4 text-primary" />
                  </div>
                )}
                <div className={`rounded-lg p-3 max-w-[85%] ${
                  message.role === "user" 
                    ? "bg-primary text-primary-foreground" 
                    : "bg-muted"
                }`}>
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                  {message.queryResult && (
                    <div className="mt-3 space-y-3">
                      <QueryResultDisplay result={message.queryResult} />
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => { exportToCSV(message.queryResult, "ai_query_result"); toast({ title: "Exported to CSV" }); }}
                      >
                        <Download className="h-3 w-3 mr-1" />
                        Export Data
                      </Button>
                    </div>
                  )}
                </div>
                {message.role === "user" && (
                  <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                    <User className="h-4 w-4 text-primary-foreground" />
                  </div>
                )}
              </div>
            ))}
            {chatMutation.isPending && (
              <div className="flex gap-3">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <Bot className="h-4 w-4 text-primary" />
                </div>
                <div className="bg-muted rounded-lg p-3 flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="text-sm text-muted-foreground">Analyzing and fetching data...</span>
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyPress}
            placeholder="Ask about MRR, subscribers, churn, ARPU, geographic performance..."
            className="resize-none"
            rows={2}
          />
          <Button 
            onClick={handleSend} 
            disabled={chatMutation.isPending || !input.trim()}
            size="icon"
            className="h-auto"
          >
            {chatMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function QueryResultDisplay({ result }: { result: any }) {
  if (!result) return null;

  return (
    <div className="space-y-3 p-2 bg-background rounded border">
      {result.metrics && (
        <div className="grid grid-cols-2 gap-2 text-xs">
          {Object.entries(result.metrics).map(([key, value]) => {
            if (value == null) return null;
            const isMonetary = ['totalRevenue', 'totalMRR', 'arpu', 'revenue', 'totalBilling', 'mrr'].some(k => key.toLowerCase().includes(k.toLowerCase()));
            return (
              <div key={key} className="bg-muted/50 rounded p-2">
                <span className="text-muted-foreground capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}:</span>
                <span className="ml-1 font-semibold">
                  {isMonetary ? formatCurrency(value as number) : formatNumber(value as number)}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {result.trends && Array.isArray(result.trends) && result.trends.length > 0 && (
        <div className="h-40">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={result.trends}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey={Object.keys(result.trends[0])[0]} tick={{ fontSize: 9 }} />
              <YAxis tick={{ fontSize: 9 }} tickFormatter={(v) => formatNumber(v)} />
              <Tooltip formatter={(value: number) => formatNumber(value)} />
              {Object.keys(result.trends[0]).filter(k => k !== Object.keys(result.trends[0])[0]).slice(0, 3).map((key, i) => (
                <Line key={key} type="monotone" dataKey={key} stroke={['hsl(var(--primary))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))'][i]} strokeWidth={2} dot={false} name={key} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {result.byEntity && Array.isArray(result.byEntity) && result.byEntity.length > 0 && (
        <div className="h-40">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={result.byEntity}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="entity" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => formatNumber(v)} />
              <Tooltip formatter={(value: number) => formatNumber(value)} />
              {Object.keys(result.byEntity[0]).filter(k => k !== 'entity').slice(0, 2).map((key, i) => (
                <Bar key={key} dataKey={key} fill={['hsl(var(--primary))', 'hsl(var(--chart-2))'][i]} name={key} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {result.geographical && Array.isArray(result.geographical) && result.geographical.length > 0 && (
        <div className="h-40">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={result.geographical.slice(0, 8)}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="department" tick={{ fontSize: 9 }} interval={0} />
              <YAxis tick={{ fontSize: 9 }} tickFormatter={(v) => formatNumber(v)} />
              <Tooltip formatter={(value: number) => formatNumber(value)} />
              <Bar dataKey="revenue" fill="hsl(var(--primary))" name="Revenue" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

function ReportBuilder() {
  const { toast } = useToast();
  const [config, setConfig] = useState<ReportConfig>({
    entity: "all",
    metrics: ["billing", "subscribers"],
    dimensions: ["month"],
    filters: {},
    period: "2025"
  });
  const [result, setResult] = useState<any>(null);
  const [viewMode, setViewMode] = useState<"chart" | "table">("chart");

  const ENTITIES = [
    { value: "all", label: "All Entities" },
    { value: "alez", label: "AH - Access Haiti (Alèz)" },
    { value: "retails", label: "HN - Hainet" },
    { value: "revenue", label: "TH - Tele Haiti" },
  ];

  const METRICS = [
    { value: "billing", label: "Billing / MRR" },
    { value: "revenue", label: "Revenue" },
    { value: "transactions", label: "Transactions" },
    { value: "customers", label: "Subscribers" },
    { value: "arpu", label: "ARPU" },
  ];

  const DIMENSIONS = [
    { value: "month", label: "Month" },
    { value: "quarter", label: "Quarter" },
    { value: "year", label: "Year" },
    { value: "department", label: "Department" },
    { value: "city", label: "City" },
  ];

  const PERIODS = [
    { value: "2026", label: "2026" },
    { value: "2025", label: "2025" },
    { value: "2024", label: "2024" },
    { value: "2023", label: "2023" },
    { value: "2022", label: "2022" },
    { value: "2021", label: "2021" },
    { value: "2020", label: "2020" },
    { value: "all", label: "All Time" },
  ];

  const executeMutation = useMutation({
    mutationFn: async (queryConfig: ReportConfig) => {
      const response = await apiRequest("POST", "/api/query-center/execute", queryConfig);
      return response.json();
    },
    onSuccess: (data) => {
      setResult(data);
      toast({ title: "Query executed", description: "Report data loaded successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to execute query", variant: "destructive" });
    }
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const entityLabel = ENTITIES.find(e => e.value === config.entity)?.label || config.entity;
      const response = await apiRequest("POST", "/api/saved-queries", {
        name: `${entityLabel} - ${config.metrics.join(", ")} (${config.period})`,
        description: `Report: ${entityLabel}, Metrics: ${config.metrics.join(", ")}, Dimensions: ${config.dimensions.join(", ")}`,
        queryConfig: config,
        isPublic: false
      });
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Saved", description: "Query saved successfully" });
      queryClient.invalidateQueries({ queryKey: ["/api/saved-queries"] });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to save query", variant: "destructive" });
    }
  });

  const handleMetricToggle = (metric: string) => {
    setConfig(prev => ({
      ...prev,
      metrics: prev.metrics.includes(metric)
        ? prev.metrics.filter(m => m !== metric)
        : [...prev.metrics, metric]
    }));
  };

  const handleDimensionToggle = (dimension: string) => {
    setConfig(prev => ({
      ...prev,
      dimensions: prev.dimensions.includes(dimension)
        ? prev.dimensions.filter(d => d !== dimension)
        : [...prev.dimensions, dimension]
    }));
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="lg:col-span-1">
        <CardHeader>
          <CardTitle>Report Configuration</CardTitle>
          <CardDescription>Select entity, metrics, and dimensions</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label className="font-medium">Entity</Label>
            <Select value={config.entity} onValueChange={(v) => setConfig({ ...config, entity: v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ENTITIES.map(e => (
                  <SelectItem key={e.value} value={e.value}>{e.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Separator />

          <div className="space-y-2">
            <Label className="font-medium">Metrics</Label>
            <div className="space-y-2">
              {METRICS.map(({ value, label }) => (
                <div key={value} className="flex items-center space-x-2">
                  <Checkbox
                    id={`metric-${value}`}
                    checked={config.metrics.includes(value)}
                    onCheckedChange={() => handleMetricToggle(value)}
                  />
                  <label htmlFor={`metric-${value}`} className="text-sm cursor-pointer">{label}</label>
                </div>
              ))}
            </div>
          </div>

          <Separator />

          <div className="space-y-2">
            <Label className="font-medium">Dimensions</Label>
            <div className="space-y-2">
              {DIMENSIONS.map(({ value, label }) => (
                <div key={value} className="flex items-center space-x-2">
                  <Checkbox
                    id={`dim-${value}`}
                    checked={config.dimensions.includes(value)}
                    onCheckedChange={() => handleDimensionToggle(value)}
                  />
                  <label htmlFor={`dim-${value}`} className="text-sm cursor-pointer">{label}</label>
                </div>
              ))}
            </div>
          </div>

          <Separator />

          <div className="space-y-2">
            <Label className="font-medium">Period</Label>
            <Select value={config.period} onValueChange={(v) => setConfig({ ...config, period: v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PERIODS.map(p => (
                  <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex gap-2 pt-2">
            <Button 
              onClick={() => executeMutation.mutate(config)} 
              disabled={executeMutation.isPending || config.metrics.length === 0}
              className="flex-1"
            >
              {executeMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Play className="h-4 w-4 mr-2" />}
              Run
            </Button>
            <Button 
              variant="outline" 
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending || !result}
              title="Save query"
            >
              <Save className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Report Results</span>
            {result && (
              <div className="flex items-center gap-2">
                <div className="flex border rounded-md">
                  <Button
                    variant={viewMode === "chart" ? "default" : "ghost"}
                    size="sm"
                    className="rounded-r-none h-8"
                    onClick={() => setViewMode("chart")}
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant={viewMode === "table" ? "default" : "ghost"}
                    size="sm"
                    className="rounded-l-none h-8"
                    onClick={() => setViewMode("table")}
                  >
                    <Table className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => { exportToCSV(result, `report_${config.entity}_${config.period}`); toast({ title: "Exported to CSV" }); }}
                >
                  <Download className="h-3.5 w-3.5 mr-1" />
                  Export
                </Button>
              </div>
            )}
          </CardTitle>
          <CardDescription>
            {result ? "Query results displayed below" : "Configure and run a query to see results"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {executeMutation.isPending ? (
            <div className="flex flex-col items-center justify-center h-64 gap-3">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Querying BigQuery...</p>
            </div>
          ) : result ? (
            viewMode === "chart" ? (
              <ReportChartDisplay result={result} config={config} />
            ) : (
              <ReportTableDisplay result={result} />
            )
          ) : (
            <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
              <BarChart3 className="h-12 w-12 mb-4 opacity-50" />
              <p>No data yet. Configure and run your query to see results.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function ReportChartDisplay({ result, config }: { result: any; config: ReportConfig }) {
  return (
    <div className="space-y-6">
      {result.metrics && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {result.metrics.totalRevenue != null && (
            <div className="bg-muted rounded-lg p-4">
              <p className="text-sm text-muted-foreground">Revenue</p>
              <p className="text-xl font-bold">{formatCurrency(result.metrics.totalRevenue)}</p>
            </div>
          )}
          {result.metrics.totalTransactions != null && (
            <div className="bg-muted rounded-lg p-4">
              <p className="text-sm text-muted-foreground">Transactions</p>
              <p className="text-xl font-bold">{formatNumber(result.metrics.totalTransactions)}</p>
            </div>
          )}
          {result.metrics.totalCustomers != null && (
            <div className="bg-muted rounded-lg p-4">
              <p className="text-sm text-muted-foreground">Subscribers</p>
              <p className="text-xl font-bold">{formatNumber(result.metrics.totalCustomers)}</p>
            </div>
          )}
          {result.metrics.arpu != null && (
            <div className="bg-muted rounded-lg p-4">
              <p className="text-sm text-muted-foreground">ARPU</p>
              <p className="text-xl font-bold">{formatCurrency(result.metrics.arpu)}</p>
            </div>
          )}
          {result.metrics.totalMRR != null && (
            <div className="bg-muted rounded-lg p-4">
              <p className="text-sm text-muted-foreground">MRR</p>
              <p className="text-xl font-bold">{formatCurrency(result.metrics.totalMRR)}</p>
            </div>
          )}
        </div>
      )}

      {result.trends && Array.isArray(result.trends) && result.trends.length > 0 && (
        <div>
          <p className="text-sm font-medium mb-3">Monthly Trends</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={result.trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey={Object.keys(result.trends[0])[0]} tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => formatNumber(v)} />
                <Tooltip formatter={(value: number) => formatNumber(value)} />
                <Legend />
                {Object.keys(result.trends[0]).filter(k => k !== Object.keys(result.trends[0])[0]).map((key, i) => (
                  <Line key={key} type="monotone" dataKey={key} name={key.charAt(0).toUpperCase() + key.slice(1)} stroke={['hsl(var(--primary))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))'][i % 4]} strokeWidth={2} dot={false} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {result.geographical && Array.isArray(result.geographical) && result.geographical.length > 0 && (
        <div>
          <p className="text-sm font-medium mb-3">Geographic Distribution</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={result.geographical.slice(0, 15)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => formatNumber(v)} />
                <YAxis dataKey="department" type="category" tick={{ fontSize: 10 }} width={100} />
                <Tooltip formatter={(value: number) => formatNumber(value)} />
                <Bar dataKey="revenue" name="Revenue" fill="hsl(var(--primary))" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {result.byEntity && Array.isArray(result.byEntity) && result.byEntity.length > 0 && (
        <div>
          <p className="text-sm font-medium mb-3">By Entity</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={result.byEntity}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="entity" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => formatNumber(v)} />
                <Tooltip formatter={(value: number) => formatNumber(value)} />
                <Legend />
                {Object.keys(result.byEntity[0]).filter(k => k !== 'entity').map((key, i) => (
                  <Bar key={key} dataKey={key} name={key.charAt(0).toUpperCase() + key.slice(1)} fill={['hsl(var(--primary))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))'][i % 3]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}

function ReportTableDisplay({ result }: { result: any }) {
  const renderTable = (data: any[], title: string) => {
    if (!data || data.length === 0) return null;
    const columns = Object.keys(data[0]);
    return (
      <div className="mb-6">
        <p className="text-sm font-medium mb-2">{title}</p>
        <div className="border rounded-lg overflow-auto max-h-80">
          <table className="w-full text-sm">
            <thead className="bg-muted sticky top-0">
              <tr>
                {columns.map(col => (
                  <th key={col} className="px-3 py-2 text-left font-medium capitalize whitespace-nowrap">
                    {col.replace(/([A-Z])/g, ' $1').trim()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((row, i) => (
                <tr key={i} className="border-t hover:bg-muted/50">
                  {columns.map(col => (
                    <td key={col} className="px-3 py-2 whitespace-nowrap">
                      {typeof row[col] === 'number' ? formatNumber(row[col]) : String(row[col] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div>
      {result.metrics && (
        <div className="mb-6">
          <p className="text-sm font-medium mb-2">Summary Metrics</p>
          <div className="border rounded-lg overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">Metric</th>
                  <th className="px-3 py-2 text-right font-medium">Value</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(result.metrics).map(([key, value]) => value != null && (
                  <tr key={key} className="border-t hover:bg-muted/50">
                    <td className="px-3 py-2 capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}</td>
                    <td className="px-3 py-2 text-right font-mono">{formatNumber(value as number)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {result.trends && renderTable(result.trends, "Trends")}
      {result.geographical && renderTable(result.geographical, "Geographic Distribution")}
      {result.byEntity && renderTable(result.byEntity, "By Entity")}
    </div>
  );
}

function SavedQueries() {
  const { toast } = useToast();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");

  const { data: queries, isLoading } = useQuery<SavedQuery[]>({
    queryKey: ["/api/saved-queries"]
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("DELETE", `/api/saved-queries/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/saved-queries"] });
      toast({ title: "Deleted", description: "Query deleted successfully" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to delete query", variant: "destructive" });
    }
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, name }: { id: number; name: string }) => {
      const response = await apiRequest("PATCH", `/api/saved-queries/${id}`, { name });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/saved-queries"] });
      setEditingId(null);
      toast({ title: "Updated", description: "Query name updated" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to update query", variant: "destructive" });
    }
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Saved Queries</span>
          <Badge variant="secondary">{queries?.length || 0} queries</Badge>
        </CardTitle>
        <CardDescription>Your saved report configurations and queries</CardDescription>
      </CardHeader>
      <CardContent>
        {queries && queries.length > 0 ? (
          <div className="space-y-3">
            {queries.map((query) => (
              <div key={query.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors">
                <div className="flex-1">
                  {editingId === query.id ? (
                    <div className="flex items-center gap-2">
                      <Input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="max-w-xs"
                      />
                      <Button size="sm" onClick={() => updateMutation.mutate({ id: query.id, name: editName })} disabled={updateMutation.isPending}>
                        Save
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <div>
                      <p className="font-medium">{query.name}</p>
                      {query.description && <p className="text-sm text-muted-foreground mt-0.5">{query.description}</p>}
                      <p className="text-xs text-muted-foreground mt-1">
                        Created {new Date(query.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1 ml-4">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => { setEditingId(query.id); setEditName(query.name); }}
                    title="Rename"
                  >
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => deleteMutation.mutate(query.id)}
                    disabled={deleteMutation.isPending}
                    className="text-destructive hover:text-destructive"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
            <Save className="h-10 w-10 mb-3 opacity-50" />
            <p>No saved queries yet. Build a report and save it for quick access.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
