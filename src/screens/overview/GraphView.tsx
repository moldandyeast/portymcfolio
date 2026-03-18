import { useRef, useEffect, useMemo } from "react";
import * as d3 from "d3";
import { useAppStore } from "../../store";
import type { Project } from "../../types";

const TAG_COLORS = [
  "#6fcf97", "#cfb86f", "#cf6fcf", "#6fb3cf", "#cf6f6f", "#6fcfcf",
  "#9f6fcf", "#cfcf6f", "#6f9fcf", "#cf9f6f",
];

interface Node extends d3.SimulationNodeDatum {
  id: string;
  title: string;
  tags: string[];
  status: string;
  linkCount: number;
  dimmed: boolean;
}

interface Edge {
  source: string;
  target: string;
  type: "link" | "broken";
}

function buildGraphData(projects: Project[], activeTags: string[]) {
  const nodes: Node[] = projects.map((p) => ({
    id: p.folder_name,
    title: p.title,
    tags: p.tags,
    status: p.status,
    linkCount: p.links.length,
    dimmed: activeTags.length > 0 && !activeTags.every((t) => p.tags.includes(t)),
  }));

  const edges: Edge[] = [];
  const projectNames = new Set(projects.map((p) => p.folder_name));

  for (const p of projects) {
    for (const link of p.links) {
      const target = link.replace("../", "");
      edges.push({
        source: p.folder_name,
        target,
        type: projectNames.has(target) ? "link" : "broken",
      });
    }
  }

  return { nodes, edges };
}

function getNodeColor(node: Node, tagColorMap: Map<string, string>): string {
  if (node.tags.length > 0) return tagColorMap.get(node.tags[0]) || TAG_COLORS[0];
  return "#888";
}

export function GraphView() {
  const svgRef = useRef<SVGSVGElement>(null);
  const projects = useAppStore((s) => s.projects);
  const activeTags = useAppStore((s) => s.activeTags);
  const openProject = useAppStore((s) => s.openProject);

  const tagColorMap = useMemo(() => {
    const map = new Map<string, string>();
    const allTags = new Set<string>();
    projects.forEach((p) => p.tags.forEach((t) => allTags.add(t)));
    Array.from(allTags).sort().forEach((tag, i) => {
      map.set(tag, TAG_COLORS[i % TAG_COLORS.length]);
    });
    return map;
  }, [projects]);

  const graphData = useMemo(
    () => buildGraphData(projects, activeTags),
    [projects, activeTags]
  );

  useEffect(() => {
    if (!svgRef.current) return;

    const svg = d3.select(svgRef.current);
    const width = svgRef.current.clientWidth;
    const height = svgRef.current.clientHeight;

    svg.selectAll("*").remove();

    const g = svg.append("g");

    // Zoom
    svg.call(
      d3.zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.3, 3])
        .on("zoom", (event) => g.attr("transform", event.transform))
    );

    // Build simulation
    const simulation = d3.forceSimulation(graphData.nodes as d3.SimulationNodeDatum[])
      .force("link", d3.forceLink(graphData.edges.filter((e) => e.type === "link"))
        .id((d: any) => d.id)
        .distance(120))
      .force("charge", d3.forceManyBody().strength(-200))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("collision", d3.forceCollide().radius(30));

    // Edges
    const link = g.append("g")
      .selectAll("line")
      .data(graphData.edges)
      .join("line")
      .attr("stroke", (d) => d.type === "broken" ? "#cf6f6f" : "#444")
      .attr("stroke-width", 1)
      .attr("stroke-dasharray", (d) => d.type === "broken" ? "4,4" : "none")
      .attr("opacity", 0.6);

    // Nodes
    const node = g.append("g")
      .selectAll("g")
      .data(graphData.nodes)
      .join("g")
      .attr("cursor", "pointer")
      .attr("opacity", (d) => d.dimmed ? 0.3 : 1)
      .on("click", (_event, d) => openProject(d.id, "view"))
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .call(d3.drag<any, Node>()
        .on("start", (event, d) => {
          if (!event.active) simulation.alphaTarget(0.3).restart();
          d.fx = d.x; d.fy = d.y;
        })
        .on("drag", (event, d) => { d.fx = event.x; d.fy = event.y; })
        .on("end", (event, d) => {
          if (!event.active) simulation.alphaTarget(0);
          d.fx = null; d.fy = null;
        })
      );

    node.append("circle")
      .attr("r", (d) => 8 + Math.min(d.linkCount * 2, 8))
      .attr("fill", (d) => getNodeColor(d, tagColorMap))
      .attr("stroke", "#1a1a1a")
      .attr("stroke-width", 2);

    node.append("text")
      .text((d) => d.title)
      .attr("dx", 16)
      .attr("dy", 4)
      .attr("font-size", "11px")
      .attr("fill", "#bbb")
      .attr("font-family", "'SF Mono', monospace");

    // Hover effects
    node.on("mouseenter", function (_event, d) {
      const connected = new Set<string>();
      connected.add(d.id);
      graphData.edges.forEach((e) => {
        const src = typeof e.source === "string" ? e.source : (e.source as any).id;
        const tgt = typeof e.target === "string" ? e.target : (e.target as any).id;
        if (src === d.id) connected.add(tgt);
        if (tgt === d.id) connected.add(src);
      });
      node.attr("opacity", (n) => connected.has(n.id) ? 1 : 0.15);
      link.attr("opacity", (l) => {
        const src = typeof l.source === "string" ? l.source : (l.source as any).id;
        const tgt = typeof l.target === "string" ? l.target : (l.target as any).id;
        return src === d.id || tgt === d.id ? 0.8 : 0.05;
      });
    }).on("mouseleave", function () {
      node.attr("opacity", (d) => d.dimmed ? 0.3 : 1);
      link.attr("opacity", 0.6);
    });

    simulation.on("tick", () => {
      link
        .attr("x1", (d: any) => d.source.x)
        .attr("y1", (d: any) => d.source.y)
        .attr("x2", (d: any) => d.target.x)
        .attr("y2", (d: any) => d.target.y);
      node.attr("transform", (d) => `translate(${d.x},${d.y})`);
    });

    return () => { simulation.stop(); };
  }, [graphData, tagColorMap, openProject]);

  return <svg ref={svgRef} className="w-full h-full" />;
}
