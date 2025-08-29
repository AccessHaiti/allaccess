import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import BigQueryExplorer from "@/components/bigquery-explorer";
import BigQueryDebug from "@/components/bigquery-debug";

export default function BigQueryExplorerPage() {
  return (
    <div className="p-6">
      <Tabs defaultValue="explorer" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="explorer">Explorateur</TabsTrigger>
          <TabsTrigger value="debug">Diagnostic</TabsTrigger>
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