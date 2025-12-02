import { useState } from "react";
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
import { MessageSquare, BarChart3, Save, Send, Loader2, Play, Trash2, Edit2, Plus, Bot, User, Download, RefreshCw } from "lucide-react";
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

export default function QueryCenter() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("chat");

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <Link href="/">
                <span className="text-lg sm:text-xl font-bold tracking-tight cursor-pointer hover:text-blue-100">
                  HTV Group Analytics
                </span>
              </Link>
              <span className="text-blue-100 text-sm hidden md:inline">/ Query Center</span>
            </div>
            <div className="flex items-center space-x-2">
              <Link href="/">
                <Button variant="ghost" size="sm" className="bg-white/10 hover:bg-white/20 text-white">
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
            <TabsTrigger value="chat" className="flex items-center gap-2" data-testid="tab-chat">
              <MessageSquare className="h-4 w-4" />
              <span className="hidden sm:inline">AI Chat</span>
            </TabsTrigger>
            <TabsTrigger value="builder" className="flex items-center gap-2" data-testid="tab-builder">
              <BarChart3 className="h-4 w-4" />
              <span className="hidden sm:inline">Report Builder</span>
            </TabsTrigger>
            <TabsTrigger value="saved" className="flex items-center gap-2" data-testid="tab-saved">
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
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content: "Hello! I'm your analytics assistant. You can ask me questions about your HTV Group data:\n\n• Revenue and billing trends\n• New sales and customer acquisition\n• Churn analysis and projections\n• Performance by entity (Alèz, Retails, Billing)\n\nTry asking: \"Show me the revenue trends for the last 6 months\" or \"What is the current churn rate?\""
    }
  ]);
  const [input, setInput] = useState("");

  const chatMutation = useMutation({
    mutationFn: async (userMessages: ChatMessage[]) => {
      const response = await apiRequest("POST", "/api/query-center/chat", { messages: userMessages });
      return response.json();
    },
    onSuccess: (data) => {
      setMessages(prev => [...prev, { role: "assistant", content: data.response, queryResult: data.result }]);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to process your request",
        variant: "destructive"
      });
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
    <Card className="h-[600px] flex flex-col">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2">
          <Bot className="h-5 w-5 text-primary" />
          Analytics Assistant
        </CardTitle>
        <CardDescription>Ask questions about your data in natural language</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 flex flex-col overflow-hidden">
        <ScrollArea className="flex-1 pr-4 mb-4">
          <div className="space-y-4">
            {messages.map((message, index) => (
              <div key={index} className={`flex gap-3 ${message.role === "user" ? "justify-end" : ""}`}>
                {message.role === "assistant" && (
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Bot className="h-4 w-4 text-primary" />
                  </div>
                )}
                <div className={`rounded-lg p-3 max-w-[80%] ${
                  message.role === "user" 
                    ? "bg-primary text-primary-foreground" 
                    : "bg-muted"
                }`}>
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                  {message.queryResult && (
                    <div className="mt-3 p-2 bg-background rounded border">
                      <QueryResultDisplay result={message.queryResult} />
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
                <div className="bg-muted rounded-lg p-3">
                  <Loader2 className="h-4 w-4 animate-spin" />
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
        <div className="flex gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyPress}
            placeholder="Ask about revenue, sales, churn, or any analytics question..."
            className="resize-none"
            rows={2}
            data-testid="input-chat-message"
          />
          <Button 
            onClick={handleSend} 
            disabled={chatMutation.isPending || !input.trim()}
            size="icon"
            className="h-auto"
            data-testid="button-send-message"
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

  if (result.metrics) {
    return (
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground">Key Metrics</p>
        <div className="grid grid-cols-2 gap-2 text-xs">
          {result.metrics.totalRevenue && (
            <div>
              <span className="text-muted-foreground">Revenue:</span>
              <span className="ml-1 font-medium">{formatCurrency(result.metrics.totalRevenue)}</span>
            </div>
          )}
          {result.metrics.totalTransactions && (
            <div>
              <span className="text-muted-foreground">Transactions:</span>
              <span className="ml-1 font-medium">{formatNumber(result.metrics.totalTransactions)}</span>
            </div>
          )}
          {result.metrics.totalCustomers && (
            <div>
              <span className="text-muted-foreground">Customers:</span>
              <span className="ml-1 font-medium">{formatNumber(result.metrics.totalCustomers)}</span>
            </div>
          )}
          {result.metrics.arpu && (
            <div>
              <span className="text-muted-foreground">ARPU:</span>
              <span className="ml-1 font-medium">{formatCurrency(result.metrics.arpu)}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (result.trends && Array.isArray(result.trends)) {
    return (
      <div className="h-40">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={result.trends}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="month" tick={{ fontSize: 10 }} />
            <YAxis tick={{ fontSize: 10 }} />
            <Tooltip />
            <Line type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <pre className="text-xs overflow-auto max-h-40">{JSON.stringify(result, null, 2)}</pre>
  );
}

function ReportBuilder() {
  const { toast } = useToast();
  const [config, setConfig] = useState<ReportConfig>({
    entity: "alez",
    metrics: ["revenue"],
    dimensions: ["month"],
    filters: {},
    period: "2024"
  });
  const [result, setResult] = useState<any>(null);

  const executeMutation = useMutation({
    mutationFn: async (queryConfig: ReportConfig) => {
      const response = await apiRequest("POST", "/api/query-center/execute", queryConfig);
      return response.json();
    },
    onSuccess: (data) => {
      setResult(data);
      toast({
        title: "Query Executed",
        description: "Report data loaded successfully"
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to execute query",
        variant: "destructive"
      });
    }
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/saved-queries", {
        name: `Report ${new Date().toLocaleDateString()}`,
        description: `${config.entity} report with ${config.metrics.join(", ")}`,
        queryConfig: config,
        isPublic: false
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Saved",
        description: "Query saved successfully"
      });
      queryClient.invalidateQueries({ queryKey: ["/api/saved-queries"] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to save query",
        variant: "destructive"
      });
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
          <CardDescription>Select data source, metrics, and dimensions</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label>Data Source</Label>
            <Select value={config.entity} onValueChange={(v) => setConfig({ ...config, entity: v })}>
              <SelectTrigger data-testid="select-entity">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="alez">Alèz (Prepaid)</SelectItem>
                <SelectItem value="retails">Retails (New Sales)</SelectItem>
                <SelectItem value="revenue">Billing (Subscriptions)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Separator />

          <div className="space-y-2">
            <Label>Metrics</Label>
            <div className="space-y-2">
              {["revenue", "transactions", "customers", "arpu"].map((metric) => (
                <div key={metric} className="flex items-center space-x-2">
                  <Checkbox
                    id={`metric-${metric}`}
                    checked={config.metrics.includes(metric)}
                    onCheckedChange={() => handleMetricToggle(metric)}
                    data-testid={`checkbox-metric-${metric}`}
                  />
                  <label htmlFor={`metric-${metric}`} className="text-sm capitalize cursor-pointer">
                    {metric === "arpu" ? "ARPU" : metric}
                  </label>
                </div>
              ))}
            </div>
          </div>

          <Separator />

          <div className="space-y-2">
            <Label>Dimensions</Label>
            <div className="space-y-2">
              {["month", "quarter", "year", "department", "city"].map((dim) => (
                <div key={dim} className="flex items-center space-x-2">
                  <Checkbox
                    id={`dim-${dim}`}
                    checked={config.dimensions.includes(dim)}
                    onCheckedChange={() => handleDimensionToggle(dim)}
                    data-testid={`checkbox-dimension-${dim}`}
                  />
                  <label htmlFor={`dim-${dim}`} className="text-sm capitalize cursor-pointer">
                    {dim}
                  </label>
                </div>
              ))}
            </div>
          </div>

          <Separator />

          <div className="space-y-2">
            <Label>Period</Label>
            <Select value={config.period} onValueChange={(v) => setConfig({ ...config, period: v })}>
              <SelectTrigger data-testid="select-period">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="2024">2024</SelectItem>
                <SelectItem value="2023">2023</SelectItem>
                <SelectItem value="2025">2025</SelectItem>
                <SelectItem value="all">All Time</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex gap-2">
            <Button 
              onClick={() => executeMutation.mutate(config)} 
              disabled={executeMutation.isPending}
              className="flex-1"
              data-testid="button-run-query"
            >
              {executeMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Play className="h-4 w-4 mr-2" />}
              Run Query
            </Button>
            <Button 
              variant="outline" 
              onClick={() => saveMutation.mutate()}
              disabled={saveMutation.isPending || !result}
              data-testid="button-save-query"
            >
              <Save className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Report Preview</span>
            {result && (
              <Button variant="ghost" size="sm" data-testid="button-export-data">
                <Download className="h-4 w-4 mr-2" />
                Export
              </Button>
            )}
          </CardTitle>
          <CardDescription>
            {result ? "Query results displayed below" : "Configure and run a query to see results"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {executeMutation.isPending ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : result ? (
            <ReportResultDisplay result={result} config={config} />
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

function ReportResultDisplay({ result, config }: { result: any; config: ReportConfig }) {
  return (
    <div className="space-y-6">
      {result.metrics && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {result.metrics.totalRevenue != null && (
            <div className="bg-muted rounded-lg p-4">
              <p className="text-sm text-muted-foreground">Revenue</p>
              <p className="text-2xl font-bold">{formatCurrency(result.metrics.totalRevenue)}</p>
            </div>
          )}
          {result.metrics.totalTransactions != null && (
            <div className="bg-muted rounded-lg p-4">
              <p className="text-sm text-muted-foreground">Transactions</p>
              <p className="text-2xl font-bold">{formatNumber(result.metrics.totalTransactions)}</p>
            </div>
          )}
          {result.metrics.totalCustomers != null && (
            <div className="bg-muted rounded-lg p-4">
              <p className="text-sm text-muted-foreground">Customers</p>
              <p className="text-2xl font-bold">{formatNumber(result.metrics.totalCustomers)}</p>
            </div>
          )}
          {result.metrics.arpu != null && (
            <div className="bg-muted rounded-lg p-4">
              <p className="text-sm text-muted-foreground">ARPU</p>
              <p className="text-2xl font-bold">{formatCurrency(result.metrics.arpu)}</p>
            </div>
          )}
        </div>
      )}

      {result.trends && Array.isArray(result.trends) && result.trends.length > 0 && (
        <div className="h-64">
          <p className="text-sm font-medium mb-2">Monthly Trends</p>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={result.trends}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => formatNumber(v)} />
              <Tooltip formatter={(value: number) => formatNumber(value)} />
              <Legend />
              <Line type="monotone" dataKey="revenue" name="Revenue" stroke="hsl(var(--primary))" strokeWidth={2} />
              <Line type="monotone" dataKey="transactions" name="Transactions" stroke="hsl(var(--chart-2))" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {result.geographical && Array.isArray(result.geographical) && result.geographical.length > 0 && (
        <div className="h-64">
          <p className="text-sm font-medium mb-2">Geographic Distribution</p>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={result.geographical.slice(0, 10)}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="department" tick={{ fontSize: 10 }} height={60} interval={0} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => formatNumber(v)} />
              <Tooltip formatter={(value: number) => formatNumber(value)} />
              <Bar dataKey="revenue" name="Revenue" fill="hsl(var(--primary))" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {result.byEntity && Array.isArray(result.byEntity) && result.byEntity.length > 0 && (
        <div className="h-64">
          <p className="text-sm font-medium mb-2">By Entity</p>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={result.byEntity}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="entity" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => formatNumber(v)} />
              <Tooltip formatter={(value: number) => formatNumber(value)} />
              <Bar dataKey="totalBilling" name="Billing" fill="hsl(var(--primary))" />
              <Bar dataKey="subscribers" name="Subscribers" fill="hsl(var(--chart-2))" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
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
      toast({
        title: "Deleted",
        description: "Query deleted successfully"
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete query",
        variant: "destructive"
      });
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
      toast({
        title: "Updated",
        description: "Query name updated"
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update query",
        variant: "destructive"
      });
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
          <div className="space-y-4">
            {queries.map((query) => (
              <div key={query.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors">
                <div className="flex-1">
                  {editingId === query.id ? (
                    <div className="flex items-center gap-2">
                      <Input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="max-w-xs"
                        data-testid={`input-edit-name-${query.id}`}
                      />
                      <Button
                        size="sm"
                        onClick={() => updateMutation.mutate({ id: query.id, name: editName })}
                        disabled={updateMutation.isPending}
                        data-testid={`button-save-edit-${query.id}`}
                      >
                        Save
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingId(null)}
                        data-testid={`button-cancel-edit-${query.id}`}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <>
                      <h3 className="font-medium">{query.name}</h3>
                      {query.description && (
                        <p className="text-sm text-muted-foreground mt-1">{query.description}</p>
                      )}
                      <div className="flex items-center gap-2 mt-2">
                        <Badge variant="outline">
                          {(query.queryConfig as any)?.entity || "N/A"}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          Updated {new Date(query.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => {
                      setEditingId(query.id);
                      setEditName(query.name);
                    }}
                    data-testid={`button-edit-query-${query.id}`}
                  >
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => deleteMutation.mutate(query.id)}
                    disabled={deleteMutation.isPending}
                    data-testid={`button-delete-query-${query.id}`}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
            <Save className="h-12 w-12 mb-4 opacity-50" />
            <p>No saved queries yet.</p>
            <p className="text-sm">Use the Report Builder to create and save queries.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
