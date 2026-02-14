import { useState, useEffect } from "react";
import { Database, Table, FileText, Search, Eye, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery } from "@tanstack/react-query";

interface Dataset {
  id: string;
  metadata: any;
}

interface Table {
  id: string;
  metadata: any;
}

interface TableSchema {
  schema: { fields: Array<{ name: string; type: string; mode?: string }> };
  numRows: string;
  creationTime: string;
  lastModifiedTime: string;
}

export default function BigQueryExplorer() {
  const [selectedDataset, setSelectedDataset] = useState<string>("");
  const [selectedTable, setSelectedTable] = useState<string>("");

  // Fetch datasets
  const { data: datasetsData, isLoading: loadingDatasets } = useQuery({
    queryKey: ['/api/bigquery/datasets'],
    enabled: true
  });

  // Fetch tables for selected dataset
  const { data: tablesData, isLoading: loadingTables } = useQuery({
    queryKey: ['/api/bigquery/datasets', selectedDataset, 'tables'],
    enabled: !!selectedDataset
  });

  // Fetch schema for selected table
  const { data: schemaData, isLoading: loadingSchema } = useQuery({
    queryKey: ['/api/bigquery/datasets', selectedDataset, 'tables', selectedTable, 'schema'],
    enabled: !!selectedDataset && !!selectedTable
  });

  // Fetch preview data for selected table
  const { data: previewData, isLoading: loadingPreview } = useQuery({
    queryKey: ['/api/bigquery/datasets', selectedDataset, 'tables', selectedTable, 'preview'],
    enabled: !!selectedDataset && !!selectedTable
  });

  const datasets: Dataset[] = datasetsData?.datasets || [];
  const tables: Table[] = tablesData?.tables || [];
  const schema: TableSchema = schemaData;
  const preview = previewData?.data || [];

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center space-x-2">
        <Database className="w-6 h-6 text-blue-600" />
        <h1 className="text-2xl font-bold">Explorateur BigQuery</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Datasets Panel */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Database className="w-4 h-4" />
              <span>Datasets ({datasets.length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loadingDatasets ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="ml-2 text-sm">Chargement...</span>
              </div>
            ) : (
              <div className="space-y-2">
                {datasets.map((dataset) => (
                  <Button
                    key={dataset.id}
                    variant={selectedDataset === dataset.id ? "default" : "outline"}
                    className="w-full justify-start text-left"
                    onClick={() => {
                      setSelectedDataset(dataset.id);
                      setSelectedTable("");
                    }}
                    data-testid={`button-select-dataset-${dataset.id}`}
                  >
                    <Database className="w-4 h-4 mr-2" />
                    {dataset.id}
                  </Button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Tables Panel */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Table className="w-4 h-4" />
              <span>Tables ({tables.length})</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!selectedDataset ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                Sélectionnez un dataset
              </p>
            ) : loadingTables ? (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="ml-2 text-sm">Chargement...</span>
              </div>
            ) : (
              <div className="space-y-2">
                {tables.map((table) => (
                  <Button
                    key={table.id}
                    variant={selectedTable === table.id ? "default" : "outline"}
                    className="w-full justify-start text-left"
                    onClick={() => setSelectedTable(table.id)}
                    data-testid={`button-select-table-${table.id}`}
                  >
                    <Table className="w-4 h-4 mr-2" />
                    {table.id}
                  </Button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Details Panel */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <FileText className="w-4 h-4" />
              <span>Détails</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!selectedTable ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                Sélectionnez une table
              </p>
            ) : (
              <div className="space-y-4">
                {loadingSchema ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="w-4 h-4 animate-spin" />
                  </div>
                ) : schema ? (
                  <div className="space-y-2">
                    <div className="text-sm">
                      <strong>Lignes:</strong> {parseInt(schema.numRows).toLocaleString()}
                    </div>
                    <div className="text-sm">
                      <strong>Colonnes:</strong> {schema.schema?.fields?.length || 0}
                    </div>
                    <div className="text-sm">
                      <strong>Modifié:</strong> {new Date(parseInt(schema.lastModifiedTime)).toLocaleDateString()}
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Table Details */}
      {selectedTable && schema && (
        <Card>
          <CardHeader>
            <CardTitle>
              {selectedDataset}.{selectedTable}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="schema" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="schema">Schéma</TabsTrigger>
                <TabsTrigger value="preview">Aperçu</TabsTrigger>
              </TabsList>
              
              <TabsContent value="schema" className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse border border-gray-200">
                    <thead>
                      <tr className="bg-muted/30">
                        <th className="border border-gray-200 px-4 py-2 text-left">Colonne</th>
                        <th className="border border-gray-200 px-4 py-2 text-left">Type</th>
                        <th className="border border-gray-200 px-4 py-2 text-left">Mode</th>
                      </tr>
                    </thead>
                    <tbody>
                      {schema.schema?.fields?.map((field, index) => (
                        <tr key={index} className={index % 2 === 0 ? "bg-background" : "bg-muted/30"}>
                          <td className="border border-gray-200 px-4 py-2 font-medium">{field.name}</td>
                          <td className="border border-gray-200 px-4 py-2">{field.type}</td>
                          <td className="border border-gray-200 px-4 py-2">{field.mode || "NULLABLE"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </TabsContent>
              
              <TabsContent value="preview" className="space-y-4">
                {loadingPreview ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="ml-2 text-sm">Chargement des données...</span>
                  </div>
                ) : preview.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm border-collapse border border-gray-200">
                      <thead>
                        <tr className="bg-muted/30">
                          {Object.keys(preview[0]).map((key) => (
                            <th key={key} className="border border-gray-200 px-4 py-2 text-left">{key}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {preview.slice(0, 5).map((row, index) => (
                          <tr key={index} className={index % 2 === 0 ? "bg-background" : "bg-muted/30"}>
                            {Object.values(row).map((value, colIndex) => (
                              <td key={colIndex} className="border border-gray-200 px-4 py-2">
                                {typeof value === 'object' ? JSON.stringify(value) : String(value).substring(0, 50)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="text-xs text-muted-foreground mt-2">
                      Affichage des 5 premières lignes sur {preview.length} chargées
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    Aucune donnée trouvée
                  </p>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}
    </div>
  );
}