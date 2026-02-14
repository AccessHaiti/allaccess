import { useState, useEffect } from "react";
import { Database, CheckCircle, XCircle, AlertCircle, Search } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";

interface BigQueryStatus {
  connected: boolean;
  error?: string;
}

export default function BigQueryStatus() {
  const [status, setStatus] = useState<BigQueryStatus | null>(null);
  const [loading, setLoading] = useState(false);

  const checkStatus = async () => {
    try {
      const response = await fetch('/api/bigquery/status');
      const data = await response.json();
      setStatus(data);
    } catch (error) {
      setStatus({ connected: false, error: 'Failed to check status' });
    }
  };

  const initializeBigQuery = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/bigquery/initialize', { method: 'POST' });
      const data = await response.json();
      setStatus({ connected: data.connected, error: data.error });
    } catch (error) {
      setStatus({ connected: false, error: 'Failed to initialize' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkStatus();
  }, []);

  if (!status) {
    return (
      <Card className="bg-muted/30">
        <CardContent className="p-4">
          <div className="flex items-center space-x-2">
            <Database className="w-4 h-4 text-gray-500" />
            <span className="text-sm text-gray-600">Checking BigQuery status...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={`${status.connected ? 'bg-green-50 border-green-200' : 'bg-orange-50 border-orange-200'}`}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Database className="w-4 h-4 text-gray-600" />
            <span className="text-sm font-medium">BigQuery</span>
            {status.connected ? (
              <CheckCircle className="w-4 h-4 text-green-600" />
            ) : (
              <XCircle className="w-4 h-4 text-orange-600" />
            )}
          </div>
          
          <div className="flex items-center space-x-2">
            <span className={`text-xs px-2 py-1 rounded ${
              status.connected 
                ? 'bg-green-100 text-green-700' 
                : 'bg-orange-100 text-orange-700'
            }`}>
              {status.connected ? 'Connecté' : 'Données simulées'}
            </span>
            
            <div className="flex items-center space-x-2">
              {!status.connected && (
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={initializeBigQuery}
                  disabled={loading}
                  className="text-xs"
                >
                  {loading ? 'Connexion...' : 'Connecter BQ'}
                </Button>
              )}
              
              <Link href="/bigquery">
                <Button 
                  size="sm" 
                  variant="outline" 
                  className="text-xs"
                  data-testid="button-bigquery-explorer"
                >
                  <Search className="w-3 h-3 mr-1" />
                  Explorer
                </Button>
              </Link>
            </div>
          </div>
        </div>
        
        {status.error && (
          <div className="mt-2 flex items-center space-x-1 text-xs text-orange-600">
            <AlertCircle className="w-3 h-3" />
            <span>{status.error}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}