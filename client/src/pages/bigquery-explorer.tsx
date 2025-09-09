import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import BigQueryExplorer from "@/components/bigquery-explorer";
import BigQueryDebug from "@/components/bigquery-debug";
import BigQueryProtected from "@/components/bigquery-protected";
import { useBigQueryAuth } from "@/hooks/useBigQueryAuth";
import { LogOut } from "lucide-react";

export default function BigQueryExplorerPage() {
  return (
    <BigQueryProtected>
      <BigQueryExplorerContent />
    </BigQueryProtected>
  );
}

function BigQueryExplorerContent() {
  const { logout, isLoggingOut } = useBigQueryAuth();

  const handleLogout = async () => {
    try {
      await logout();
      window.location.reload();
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold">BigQuery Explorer</h1>
        <Button
          variant="outline"
          onClick={handleLogout}
          disabled={isLoggingOut}
          data-testid="button-logout"
        >
          <LogOut className="w-4 h-4 mr-2" />
          {isLoggingOut ? "Logging out..." : "Logout"}
        </Button>
      </div>
      
      <Tabs defaultValue="explorer" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="explorer">Explorer</TabsTrigger>
          <TabsTrigger value="debug">Debug</TabsTrigger>
        </TabsList>
        
        <TabsContent value="explorer">
          <BigQueryExplorer />
        </TabsContent>
        
        <TabsContent value="debug">
          <BigQueryDebug />
        </TabsContent>
      </Tabs>
    </div>
  );
}