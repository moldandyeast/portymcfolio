import { useRef, useEffect, useMemo } from "react";
import * as d3 from "d3";
import { useAppStore } from "../../store";
import type { Project } from "../../types";

function getVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function getTagColors(): string[] {
  return Array.from({ length: 6 }, (_, i) => getVar(`--tag-${i}-fg`) || "#888");
}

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
  type: "link" | "broken" | "tag";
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
  const seen = new Set<string>();

  // Explicit links
  for (const p of projects) {
    for (const link of p.links) {
      const target = link.replace("../", "");
      const key = [p.folder_name, target].sort().join("::");
      if (!seen.has(key)) {
        seen.add(key);
        edges.push({ source: p.folder_name, target, type: projectNames.has(target) ? "link" : "broken" });
      }
    }
  }

  // Tag-based connections: any shared tag creates an edge
  for (let i = 0; i < projects.length; i++) {
    for (let j = i + 1; j < projects.length; j++) {
      const shared = projects[i].tags.filter((t) => projects[j].tags.includes(t));
      if (shared.length > 0) {
        const key = [projects[i].folder_name, projects[j].folder_name].sort().join("::");
        if (!seen.has(key)) {
          seen.add(key);
          edges.push({ source: projects[i].folder_name, target: projects[j].folder_name, type: "tag" });
        }
      }
    }
  }

  // Update link counts to include tag edges
  const edgeCounts = new Map<string, number>();
  edges.forEach((e) => {
    const src = typeof e.source === "string" ? e.source : (e.source as any).id;
    const tgt = typeof e.target === "string" ? e.target : (e.target as any).id;
    edgeCounts.set(src, (edgeCounts.get(src) || 0) + 1);
    edgeCounts.set(tgt, (edgeCounts.get(tgt) || 0) + 1);
  });
  nodes.forEach((n) => { n.linkCount = edgeCounts.get(n.id) || 0; });

  return { nodes, edges };
}

function getNodeColor(node: Node, tagColorMap: Map<string, string>): string {
  if (node.tags.length > 0) return tagColorMap.get(node.tags[0]) || getVar("--text-muted");
  return getVar("--text-muted");
}

export function GraphView() {
  const svgRef = useRef<SVGSVGElement>(null);
  const allProjects = useAppStore((s) => s.projects);
  const showHidden = useAppStore((s) => s.showHidden);
  const activeTags = useAppStore((s) => s.activeTags);
  const openProject = useAppStore((s) => s.openProject);

  const projects = useMemo(() =>
    showHidden ? allProjects : allProjects.filter((p) => !p.extra_fields?.hidden),
    [allProjects, showHidden]
  );

  const tagColorMap = useMemo(() => {
    const colors = getTagColors();
    const map = new Map<string, string>();
    const allTags = new Set<string>();
    projects.forEach((p) => p.tags.forEach((t) => allTags.add(t)));
    Array.from(allTags).sort().forEach((tag, i) => {
      map.set(tag, colors[i % colors.length]);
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
      .force("link", d3.forceLink(graphData.edges.filter((e) => e.type !== "broken"))
        .id((d: any) => d.id)
        .distance((d: any) => d.type === "tag" ? 160 : 100))
      .force("charge", d3.forceManyBody().strength(-200))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("collision", d3.forceCollide().radius(30));

    const brokenColor = getVar("--status-draft-fg") || "#cf6f6f";
    const edgeColor = getVar("--border") || "#333";
    const tagEdgeColor = getVar("--text-muted") || "#555";
    const bgColor = getVar("--bg") || "#1a1a1a";
    const textColor = getVar("--text-secondary") || "#bbb";

    // Edges
    const link = g.append("g")
      .selectAll("line")
      .data(graphData.edges)
      .join("line")
      .attr("stroke", (d) => d.type === "broken" ? brokenColor : d.type === "tag" ? tagEdgeColor : edgeColor)
      .attr("stroke-width", (d) => d.type === "link" ? 1.5 : 0.5)
      .attr("stroke-dasharray", (d) => d.type === "broken" ? "4,4" : d.type === "tag" ? "2,3" : "none")
      .attr("opacity", (d) => d.type === "tag" ? 0.3 : 0.6);

    // Nodes
    const node = g.append("g")
      .selectAll("g")
      .data(graphData.nodes)
      .join("g")
      .attr("cursor", "pointer")
      .attr("opacity", (d) => d.dimmed ? 0.3 : 1)
      .on("click", (_event, d) => openProject(d.id, "doc"))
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
      .attr("stroke", bgColor)
      .attr("stroke-width", 2);

    node.append("text")
      .text((d) => d.title)
      .attr("dx", 16)
      .attr("dy", 4)
      .attr("font-size", "11px")
      .attr("fill", textColor)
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
