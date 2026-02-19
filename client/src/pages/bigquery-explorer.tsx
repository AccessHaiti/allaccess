import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import BigQueryExplorer from "@/components/bigquery-explorer";
import BigQueryDebug from "@/components/bigquery-debug";
import BigQueryProtected from "@/components/bigquery-protected";
import AppSidebar from "@/components/app-sidebar";

export default function BigQueryExplorerPage() {
  return (
    <BigQueryProtected>
      <BigQueryExplorerContent />
    </BigQueryProtected>
  );
}

function BigQueryExplorerContent() {
  return (
    <AppSidebar pageTitle="BigQuery Explorer">
      <div className="p-6">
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
    </AppSidebar>
  );
}