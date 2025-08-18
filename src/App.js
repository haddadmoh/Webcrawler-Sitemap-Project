import React, { useState, useEffect, useCallback } from 'react';
import ReactFlow, {
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  Panel,
  Handle,
  Position,
  MarkerType,
} from 'reactflow';
import 'reactflow/dist/style.css';

// Custom node component
const CustomNode = ({ data }) => {
  const getNodeColor = (status) => {
    switch (status) {
      case 'both': return '#10b981'; // Green - found in both
      case 'sitemap': return '#3b82f6'; // Blue - sitemap only
      case 'crawler': return '#f59e0b'; // Amber - crawler only
      default: return '#6b7280'; // Gray - unknown
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'both': return 'Both';
      case 'sitemap': return 'Sitemap';
      case 'crawler': return 'Crawler';
      default: return 'Unknown';
    }
  };

  return (
    <div 
      className="px-3 py-2 shadow-lg rounded-lg bg-white border-2 min-w-[150px]"
      style={{ borderColor: getNodeColor(data.status) }}
    >
      {/* Target and Source handles so edges can attach to this custom node */}
      <Handle type="target" position={Position.Left} style={{ background: '#6b7280' }} />
      <div className="text-sm font-bold text-gray-800 truncate max-w-[200px]" title={data.url}>
        {data.label}
      </div>
      <div 
        className="text-xs px-2 py-1 rounded mt-1 text-white font-medium"
        style={{ backgroundColor: getNodeColor(data.status) }}
      >
        {getStatusText(data.status)}
      </div>
      <Handle type="source" position={Position.Right} style={{ background: '#6b7280' }} />
    </div>
  );
};

// Node types configuration
const nodeTypes = {
  custom: CustomNode,
};

// Main component
const WebCrawlerVisualizer = () => {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [loading, setLoading] = useState(false);
  const [crawling, setCrawling] = useState(false);
  const [stats, setStats] = useState(null);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  // API base URL - adjust this to match your backend
  const API_BASE = 'http://localhost:3000/api';

  // Handle edge connections
  const onConnect = useCallback(
    (params) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  // Fetch stats from backend
  const fetchStats = async () => {
    try {
      const response = await fetch(`${API_BASE}/stats`);
      if (response.ok) {
        const data = await response.json();
        setStats(data);
      }
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    }
  };

  // Fetch graph data from backend
  const fetchGraphData = async () => {
    setLoading(true);
    setError('');
    
    try {
      const response = await fetch(`${API_BASE}/graph-data`);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const data = await response.json();
      
      // Transform nodes for React Flow
      const flowNodes = data.nodes.map(node => ({
        id: node.id,
        type: 'custom',
        position: { 
          x: Math.random() * 800, 
          y: Math.random() * 600 
        },
        data: {
          ...node.data,
          label: node.label,
          url: node.url,
          status: node.status
        }
      }));

      // Transform edges for React Flow
      const flowEdges = data.edges.map(edge => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        type: 'smoothstep',
        style: { stroke: '#94a3b8', strokeWidth: 2 },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: '#94a3b8',
        },
      }));

      setNodes(flowNodes);
      setEdges(flowEdges);
      
    } catch (err) {
      setError(`Failed to load graph data: ${err.message}`);
      console.error('Graph data error:', err);
    } finally {
      setLoading(false);
    }
  };

  // Start crawling
  const startCrawling = async () => {
    if (!url.trim()) {
      setError('Please enter a URL');
      return;
    }

    setCrawling(true);
    setError('');
    
    try {
      const response = await fetch(`${API_BASE}/scrape`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: url.trim() }),
      });

      const data = await response.json();
      
      if (response.ok) {
        setStats(data.results);
        // Automatically fetch graph data after crawling
        await fetchGraphData();
      } else {
        setError(data.error || 'Failed to start crawling');
      }
    } catch (err) {
      setError(`Crawling failed: ${err.message}`);
    } finally {
      setCrawling(false);
    }
  };

  // Load graph data on component mount
  useEffect(() => {
    fetchStats();
    fetchGraphData();
  }, []);

  // Auto-refresh stats every 30 seconds
  useEffect(() => {
    const interval = setInterval(fetchStats, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="w-full h-screen bg-gray-50">
      {/* Header Panel */}
      <div className="bg-white shadow-sm border-b p-4">
        <div className="max-w-6xl mx-auto">
          <h1 className="text-2xl font-bold text-gray-800 mb-4">
            Web Crawler Link Visualizer
          </h1>
          
          {/* Controls */}
          <div className="flex flex-wrap gap-4 items-center">
            <div className="flex gap-2 flex-1 min-w-[300px]">
              <input
                type="url"
                placeholder="Enter website URL to crawl..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                disabled={crawling}
              />
              <button
                onClick={startCrawling}
                disabled={crawling || !url.trim()}
                className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
              >
                {crawling ? 'Crawling...' : 'Start Crawl'}
              </button>
            </div>
            
            <button
              onClick={fetchGraphData}
              disabled={loading}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              {loading ? 'Loading...' : 'Refresh Graph'}
            </button>
          </div>

          {/* Error Display */}
          {error && (
            <div className="mt-3 p-3 bg-red-100 border border-red-300 text-red-700 rounded-lg">
              {error}
            </div>
          )}

          {/* Stats Display */}
          {stats && (
            <div className="mt-4 grid grid-cols-2 md:grid-cols-6 gap-4">
              <div className="bg-blue-50 p-3 rounded-lg">
                <div className="text-2xl font-bold text-blue-600">{stats.totalLinks}</div>
                <div className="text-sm text-blue-800">Total Links</div>
              </div>
              <div className="bg-green-50 p-3 rounded-lg">
                <div className="text-2xl font-bold text-green-600">{stats.crawledLinks}</div>
                <div className="text-sm text-green-800">Crawled</div>
              </div>
              <div className="bg-purple-50 p-3 rounded-lg">
                <div className="text-2xl font-bold text-purple-600">{stats.sitemapLinks}</div>
                <div className="text-sm text-purple-800">Sitemap</div>
              </div>
              <div className="bg-amber-50 p-3 rounded-lg">
                <div className="text-2xl font-bold text-amber-600">{stats.crawlerOnly}</div>
                <div className="text-sm text-amber-800">Crawler Only</div>
              </div>
              <div className="bg-indigo-50 p-3 rounded-lg">
                <div className="text-2xl font-bold text-indigo-600">{stats.sitemapOnly}</div>
                <div className="text-sm text-indigo-800">Sitemap Only</div>
              </div>
              <div className="bg-gray-50 p-3 rounded-lg">
                <div className="text-2xl font-bold text-gray-600">{stats.totalRelations}</div>
                <div className="text-sm text-gray-800">Relations</div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* React Flow Graph */}
      <div className="flex-1" style={{ height: 'calc(100vh - 200px)' }}>
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-4 text-gray-600">Loading graph data...</p>
            </div>
          </div>
        ) : nodes.length > 0 ? (
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodeTypes={nodeTypes}
            fitView
            fitViewOptions={{ padding: 0.1 }}
          >
            <Controls />
            <MiniMap 
              nodeStrokeColor={(n) => {
                switch (n.data?.status) {
                  case 'both': return '#10b981';
                  case 'sitemap': return '#3b82f6';
                  case 'crawler': return '#f59e0b';
                  default: return '#6b7280';
                }
              }}
              nodeColor={(n) => {
                switch (n.data?.status) {
                  case 'both': return '#10b981';
                  case 'sitemap': return '#3b82f6';
                  case 'crawler': return '#f59e0b';
                  default: return '#6b7280';
                }
              }}
            />
            <Background variant="dots" gap={20} size={1} />
            
            {/* Legend Panel */}
            <Panel position="top-right" className="bg-white p-4 rounded-lg shadow-lg border">
              <h3 className="font-semibold mb-3 text-gray-800">Legend</h3>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-green-500 rounded"></div>
                  <span className="text-sm">Both (Sitemap + Crawled)</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-blue-500 rounded"></div>
                  <span className="text-sm">Sitemap Only</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-4 h-4 bg-amber-500 rounded"></div>
                  <span className="text-sm">Crawler Only</span>
                </div>
              </div>
            </Panel>
          </ReactFlow>
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="text-6xl mb-4">🕸️</div>
              <h2 className="text-xl font-semibold text-gray-700 mb-2">No Graph Data</h2>
              <p className="text-gray-500 mb-4">Start by crawling a website or refresh to load existing data</p>
              <button
                onClick={fetchGraphData}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium"
              >
                Load Graph Data
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default WebCrawlerVisualizer;