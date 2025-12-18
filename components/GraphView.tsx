import React, { useEffect, useRef, useState } from 'react';
import { getAllRecords } from '../services/db';

// --- Types ---

type NodeType = 'symptom' | 'formula' | 'herb';

interface GraphNode {
  id: string;
  label: string;
  type: NodeType;
  val: number; // weight/degree
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface GraphLink {
  source: string; // Node ID
  target: string; // Node ID
  value: number;
}

interface GraphData {
  nodes: GraphNode[];
  links: GraphLink[];
}

// --- Constants ---

const COLORS = {
  symptom: '#f43f5e', // Rose 500
  formula: '#0ea5e9', // Sky 500
  herb: '#10b981',    // Emerald 500
};

const NODE_RADIUS_BASE = 4;
const REPULSION = 150;
const SPRING_LENGTH = 100;

// --- Helper Functions ---

const processData = (): GraphData => {
  const records = getAllRecords();
  const nodesMap = new Map<string, GraphNode>();
  const linksMap = new Map<string, GraphLink>();

  const addNode = (id: string, type: NodeType, label: string) => {
    if (!nodesMap.has(id)) {
      nodesMap.set(id, {
        id,
        label,
        type,
        val: 1,
        x: Math.random() * 800,
        y: Math.random() * 600,
        vx: 0,
        vy: 0,
      });
    } else {
      const node = nodesMap.get(id)!;
      node.val += 1;
    }
  };

  const addLink = (source: string, target: string) => {
    // Canonicalize key to avoid duplicate edges in undirected graph
    const [a, b] = source < target ? [source, target] : [target, source];
    const key = `${a}-${b}`;
    
    if (!linksMap.has(key)) {
      linksMap.set(key, { source, target, value: 1 });
    } else {
      linksMap.get(key)!.value += 1;
    }
  };

  records.forEach(r => {
    if (r.status !== 'completed' || !r.structured || !r.prescription) return;

    // 1. Formula Node
    const formId = `form-${r.prescription.formula_name}`;
    addNode(formId, 'formula', r.prescription.formula_name);

    // 2. Identify Symptoms (Nodes)
    const symptomIds: string[] = [];
    
    // Add Chief Complaint (truncated for grouping)
    if (r.structured.chief_complaint) {
        const rawCC = r.structured.chief_complaint;
        // Group by first 10 chars to cluster similar complaints
        const label = rawCC.length > 10 ? rawCC.substring(0, 10) + '...' : rawCC;
        const ccId = `sym-cc-${label}`; 
        addNode(ccId, 'symptom', label);
        symptomIds.push(ccId);
    }

    // Add Symptoms from array
    r.structured.symptoms.forEach(sym => {
        const symId = `sym-${sym}`;
        addNode(symId, 'symptom', sym);
        symptomIds.push(symId);
    });

    // 3. Herbs and Connections
    // "药物直接连接方剂和症状" -> Herb is the hub
    r.prescription.herbs.forEach(h => {
        const herbId = `herb-${h.name}`;
        addNode(herbId, 'herb', h.name);

        // Link: Herb <-> Formula (Composition)
        addLink(herbId, formId);

        // Link: Herb <-> Symptoms (Efficacy)
        symptomIds.forEach(symId => {
            addLink(herbId, symId);
        });
    });
  });

  return {
    nodes: Array.from(nodesMap.values()),
    links: Array.from(linksMap.values()),
  };
};

// --- Component ---

export const GraphView: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<GraphData>({ nodes: [], links: [] });
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, k: 1 }); // Pan & Zoom
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{x: number, y: number} | null>(null);

  // Initialize Data
  useEffect(() => {
    setData(processData());
  }, []);

  // Physics Simulation
  useEffect(() => {
    if (data.nodes.length === 0) return;

    const canvasWidth = containerRef.current?.clientWidth || 800;
    const canvasHeight = containerRef.current?.clientHeight || 600;
    
    let animationFrameId: number;
    let iteration = 0;

    const tick = () => {
      iteration++;
      
      // Annealing schedule
      const alpha = Math.max(0.01, 0.5 * Math.pow(0.99, iteration));

      // 1. Repulsion (Nodes repel each other)
      for (let i = 0; i < data.nodes.length; i++) {
        for (let j = i + 1; j < data.nodes.length; j++) {
          const a = data.nodes[i];
          const b = data.nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          let distSq = dx * dx + dy * dy;
          if (distSq === 0) { distSq = 0.1; }
          const dist = Math.sqrt(distSq);
          
          const force = (REPULSION * alpha) / (dist + 0.1); // Avoid singularity
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;

          a.vx += fx;
          a.vy += fy;
          b.vx -= fx;
          b.vy -= fy;
        }
      }

      // 2. Attraction (Links pull nodes together)
      data.links.forEach(link => {
        const source = data.nodes.find(n => n.id === link.source);
        const target = data.nodes.find(n => n.id === link.target);
        if (!source || !target) return;

        const dx = target.x - source.x;
        const dy = target.y - source.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        // Use link value (weight) to strengthen connection
        const strength = 0.05 * Math.sqrt(link.value); 
        const force = (dist - SPRING_LENGTH) * strength * alpha;
        
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;

        source.vx += fx;
        source.vy += fy;
        target.vx -= fx;
        target.vy -= fy;
      });

      // 3. Center Gravity (Keep in view)
      const cx = canvasWidth / 2;
      const cy = canvasHeight / 2;
      data.nodes.forEach(n => {
        n.vx += (cx - n.x) * 0.02 * alpha;
        n.vy += (cy - n.y) * 0.02 * alpha;

        // Apply
        n.x += n.vx;
        n.y += n.vy;

        // Friction
        n.vx *= 0.85;
        n.vy *= 0.85;
      });

      // Update State
      setData(prev => ({ ...prev })); 

      if (alpha > 0.015) { // Stop when cooled down
        animationFrameId = requestAnimationFrame(tick);
      }
    };

    animationFrameId = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(animationFrameId);
  }, [data.nodes.length]);

  // Interaction Handlers
  const handleWheel = (e: React.WheelEvent) => {
    const scaleFactor = 1.1;
    const newK = e.deltaY < 0 ? transform.k * scaleFactor : transform.k / scaleFactor;
    const clampedK = Math.min(Math.max(0.1, newK), 5);
    setTransform(prev => ({ ...prev, k: clampedK }));
  };

  const handleMouseDown = (e: React.MouseEvent) => {
      setIsDragging(true);
      dragStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
      if (!isDragging || !dragStartRef.current) return;
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      setTransform(prev => ({ ...prev, x: prev.x + dx, y: prev.y + dy }));
      dragStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseUp = () => {
      setIsDragging(false);
      dragStartRef.current = null;
  };

  const getNeighbors = (nodeId: string) => {
      const neighbors = new Set<string>();
      data.links.forEach(l => {
          if (l.source === nodeId) neighbors.add(l.target);
          if (l.target === nodeId) neighbors.add(l.source);
      });
      return neighbors;
  };

  const neighbors = hoveredNode ? getNeighbors(hoveredNode) : new Set();

  return (
    <div className="h-full w-full relative overflow-hidden bg-slate-50 dark:bg-slate-900 transition-colors duration-300 animate-fade-in cursor-grab active:cursor-grabbing" ref={containerRef}>
      {/* Legend */}
      <div className="absolute top-4 left-4 z-10 bg-white/90 dark:bg-slate-800/90 backdrop-blur p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xl select-none transition-colors duration-300">
          <h2 className="text-slate-800 dark:text-white font-bold mb-3 flex items-center gap-2 transition-colors duration-300">
            <svg className="w-5 h-5 text-teal-500 dark:text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.384-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" /></svg>
            关系图谱
          </h2>
          <div className="space-y-2 text-xs font-medium">
             <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <span className="w-3 h-3 rounded-full" style={{background: COLORS.symptom}}></span>
                <span>症 ({data.nodes.filter(n => n.type === 'symptom').length})</span>
             </div>
             <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <span className="w-3 h-3 rounded-full" style={{background: COLORS.herb}}></span>
                <span>药 ({data.nodes.filter(n => n.type === 'herb').length})</span>
             </div>
             <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <span className="w-3 h-3 rounded-full" style={{background: COLORS.formula}}></span>
                <span>方 ({data.nodes.filter(n => n.type === 'formula').length})</span>
             </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-700 text-[10px] text-slate-400 dark:text-slate-500 transition-colors duration-300">
              探索药物与症状的直接对应规律
          </div>
      </div>

      {data.nodes.length === 0 ? (
         <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 dark:text-slate-500 gap-2 transition-colors duration-300">
            <svg className="w-12 h-12 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
            <p>暂无关联数据，请先完成一些诊疗记录</p>
         </div>
      ) : (
        <svg 
            className="w-full h-full"
            onWheel={handleWheel}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
        >
            <g transform={`translate(${transform.x}, ${transform.y}) scale(${transform.k})`}>
                {/* Links */}
                {data.links.map((link, i) => {
                    const source = data.nodes.find(n => n.id === link.source);
                    const target = data.nodes.find(n => n.id === link.target);
                    if (!source || !target) return null;
                    
                    const isDimmed = hoveredNode && source.id !== hoveredNode && target.id !== hoveredNode;
                    
                    // Thicker lines for frequent connections
                    const strokeWidth = (isDimmed ? 0.5 : 1) * Math.sqrt(link.value);
                    const opacity = isDimmed ? 0.1 : Math.min(0.8, 0.3 * link.value);

                    return (
                        <line 
                            key={i}
                            x1={source.x} y1={source.y}
                            x2={target.x} y2={target.y}
                            strokeWidth={strokeWidth}
                            strokeOpacity={opacity}
                            className="stroke-slate-300 dark:stroke-slate-600 transition-colors duration-300"
                        />
                    );
                })}

                {/* Nodes */}
                {data.nodes.map((node) => {
                    const isHovered = hoveredNode === node.id;
                    const isNeighbor = neighbors.has(node.id);
                    const isDimmed = hoveredNode && !isHovered && !isNeighbor;
                    
                    // Size depends on degree/weight
                    const radius = NODE_RADIUS_BASE + Math.log(node.val + 1) * 3;
                    const fill = COLORS[node.type];

                    return (
                        <g 
                            key={node.id} 
                            transform={`translate(${node.x}, ${node.y})`}
                            onMouseEnter={() => setHoveredNode(node.id)}
                            onMouseLeave={() => setHoveredNode(null)}
                            style={{ opacity: isDimmed ? 0.15 : 1, transition: 'opacity 0.2s' }}
                        >
                            <circle 
                                r={radius}
                                fill={fill}
                                strokeWidth={isHovered ? 2 : 1}
                                className={`transition-all duration-300 ${isHovered ? 'stroke-slate-800 dark:stroke-white' : 'stroke-white dark:stroke-slate-900'}`}
                            />
                            {/* Text Label */}
                            {(isHovered || isNeighbor || node.val > 2) && (
                                <text 
                                    dy={-radius - 6}
                                    textAnchor="middle"
                                    className={`pointer-events-none transition-all duration-300 select-none ${isHovered ? 'fill-slate-900 dark:fill-white text-sm font-bold dark:drop-shadow-md' : 'fill-slate-500 dark:fill-slate-400 text-[10px]'}`}
                                >
                                    {node.label}
                                </text>
                            )}
                        </g>
                    );
                })}
            </g>
        </svg>
      )}
    </div>
  );
};