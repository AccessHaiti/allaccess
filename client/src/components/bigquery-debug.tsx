import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, CheckCircle, Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function BigQueryDebug() {
  const [showCredentials, setShowCredentials] = useState(false);

  const { data: debugData, isLoading, refetch } = useQuery({
    queryKey: ['/api/bigquery/debug'],
    enabled: false
  });

  const handleDebug = async () => {
    try {
      await refetch();
    } catch (error) {
      console.error('Debug failed:', error);
    }
  };

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Info className="w-5 h-5" />
          <span>Diagnostic BigQuery</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Button onClick={handleDebug} disabled={isLoading}>
          {isLoading ? 'Diagnostic en cours...' : 'Lancer le diagnostic'}
        </Button>

        {debugData && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center space-x-2">
                {debugData.hasCredentials ? (
                  <CheckCircle className="w-4 h-4 text-green-600" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600" />
                )}
                <span className="text-sm">
                  Credentials: {debugData.hasCredentials ? 'Présentes' : 'Manquantes'}
                </span>
              </div>

              <div className="flex items-center space-x-2">
                {debugData.hasProjectId ? (
                  <CheckCircle className="w-4 h-4 text-green-600" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600" />
                )}
                <span className="text-sm">
                  Project ID: {debugData.hasProjectId ? 'Présent' : 'Manquant'}
                </span>
              </div>
            </div>

            {debugData.projectId && (
              <div className="text-sm">
                <strong>Project ID:</strong> {debugData.projectId}
              </div>
            )}

            {debugData.hasCredentials && (
              <div className="space-y-2">
                <div className="text-sm">
                  <strong>Credentials Length:</strong> {debugData.credentialsLength} caractères
                </div>
                
                <div className="flex items-center space-x-2">
                  {debugData.credentialsIsJson ? (
                    <CheckCircle className="w-4 h-4 text-green-600" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-orange-600" />
                  )}
                  <span className="text-sm">
                    Format JSON: {debugData.credentialsIsJson ? 'Oui' : 'Non'}
                  </span>
                </div>

                <div className="flex items-center space-x-2">
                  {debugData.credentialsIsBase64 ? (
                    <CheckCircle className="w-4 h-4 text-blue-600" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-gray-400" />
                  )}
                  <span className="text-sm">
                    Format Base64: {debugData.credentialsIsBase64 ? 'Oui' : 'Non'}
                  </span>
                </div>

                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => setShowCredentials(!showCredentials)}
                  className="text-xs"
                >
                  {showCredentials ? 'Masquer' : 'Montrer'} début des credentials
                </Button>

                {showCredentials && debugData.credentialsStart && (
                  <div className="bg-gray-100 p-3 rounded text-xs font-mono break-all">
                    {debugData.credentialsStart}...
                  </div>
                )}
              </div>
            )}

            {!debugData.credentialsIsJson && debugData.hasCredentials && (
              <div className="bg-orange-50 border border-orange-200 p-3 rounded">
                <div className="flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 text-orange-600" />
                  <span className="text-sm font-medium text-orange-800">
                    Problème détecté
                  </span>
                </div>
                <p className="text-sm text-orange-700 mt-1">
                  Les credentials ne sont pas au format JSON valide. 
                  Assurez-vous de coller le contenu JSON complet du fichier de clé de service.
                </p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}