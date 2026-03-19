import { useRef, useEffect, useMemo } from "react";
import * as d3 from "d3";
import { useAppStore } from "../../store";
import type { Project, GraphLayout } from "../../types";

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
  clients: string[];
  linkCount: number;
  dimmed: boolean;
  isTagNode?: boolean;
}

interface Edge {
  source: string;
  target: string;
  type: "link" | "broken" | "tag" | "cluster";
}

interface Props {
  layout: GraphLayout;
}

function buildGraphData(projects: Project[], activeTags: string[], layout: GraphLayout) {
  const nodes: Node[] = projects.map((p) => ({
    id: p.folder_name,
    title: p.title,
    tags: p.tags,
    status: p.status,
    clients: (p.extra_fields?.clients as string[]) || [],
    linkCount: p.links.length,
    dimmed: activeTags.length > 0 && !activeTags.every((t) => p.tags.includes(t)),
  }));

  const edges: Edge[] = [];
  const seen = new Set<string>();
  const projectNames = new Set(projects.map((p) => p.folder_name));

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

  if (layout === "force") {
    // Tag-based edges between projects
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
  } else {
    // Cluster mode: add virtual tag nodes, connect projects to their tags
    const tagSet = new Set<string>();
    projects.forEach((p) => p.tags.forEach((t) => tagSet.add(t)));
    tagSet.forEach((tag) => {
      nodes.push({
        id: `__tag__${tag}`,
        title: `#${tag}`,
        tags: [tag],
        status: "",
        clients: [],
        linkCount: 0,
        dimmed: activeTags.length > 0 && !activeTags.includes(tag),
        isTagNode: true,
      });
    });
    projects.forEach((p) => {
      p.tags.forEach((tag) => {
        edges.push({ source: p.folder_name, target: `__tag__${tag}`, type: "cluster" });
      });
    });
  }

  // Update link counts
  const counts = new Map<string, number>();
  edges.forEach((e) => {
    const src = typeof e.source === "string" ? e.source : (e.source as any).id;
    const tgt = typeof e.target === "string" ? e.target : (e.target as any).id;
    counts.set(src, (counts.get(src) || 0) + 1);
    counts.set(tgt, (counts.get(tgt) || 0) + 1);
  });
  nodes.forEach((n) => { if (!n.isTagNode) n.linkCount = counts.get(n.id) || 0; });

  return { nodes, edges };
}

function getNodeColor(node: Node, tagColorMap: Map<string, string>): string {
  if (node.isTagNode) return tagColorMap.get(node.tags[0]) || getVar("--text-muted");
  if (node.tags.length > 0) return tagColorMap.get(node.tags[0]) || getVar("--text-muted");
  return getVar("--text-muted");
}

export function GraphView({ layout }: Props) {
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
    () => buildGraphData(projects, activeTags, layout),
    [projects, activeTags, layout]
  );

  useEffect(() => {
    if (!svgRef.current) return;

    const svg = d3.select(svgRef.current);
    const width = svgRef.current.clientWidth;
    const height = svgRef.current.clientHeight;

    svg.selectAll("*").remove();
    const g = svg.append("g");

    const brokenColor = getVar("--status-draft-fg") || "#cf6f6f";
    const edgeColor = getVar("--border") || "#333";
    const tagEdgeColor = getVar("--text-muted") || "#555";
    const bgColor = getVar("--bg") || "#1a1a1a";
    const textColor = getVar("--text-secondary") || "#bbb";

    // Simulation
    const simulation = d3.forceSimulation(graphData.nodes as d3.SimulationNodeDatum[])
      .force("link", d3.forceLink(graphData.edges.filter((e) => e.type !== "broken"))
        .id((d: any) => d.id)
        .distance((d: any) => {
          if (d.type === "cluster") return 60;
          if (d.type === "tag") return 140;
          return 90;
        }))
      .force("charge", d3.forceManyBody().strength((d: any) => d.isTagNode ? -400 : -150))
      .force("center", d3.forceCenter(width / 2, height / 2))
      .force("collision", d3.forceCollide().radius((d: any) => d.isTagNode ? 30 : 20));

    // Edges
    const link = g.append("g")
      .selectAll("line")
      .data(graphData.edges)
      .join("line")
      .attr("stroke", (d) => {
        if (d.type === "broken") return brokenColor;
        if (d.type === "cluster") return tagEdgeColor;
        if (d.type === "tag") return tagEdgeColor;
        return edgeColor;
      })
      .attr("stroke-width", (d) => d.type === "link" ? 1.5 : 0.5)
      .attr("stroke-dasharray", (d) => d.type === "broken" ? "4,4" : d.type === "tag" || d.type === "cluster" ? "2,3" : "none")
      .attr("opacity", (d) => d.type === "tag" || d.type === "cluster" ? 0.25 : 0.5);

    // Nodes
    const node = g.append("g")
      .selectAll("g")
      .data(graphData.nodes)
      .join("g")
      .attr("cursor", (d) => d.isTagNode ? "default" : "pointer")
      .attr("opacity", (d) => d.dimmed ? 0.2 : 1)
      .on("click", (_event, d) => { if (!d.isTagNode) openProject(d.id, "doc"); })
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

    // Tag nodes: larger, different shape
    node.filter((d) => !!d.isTagNode).append("rect")
      .attr("x", -20).attr("y", -10).attr("width", 40).attr("height", 20)
      .attr("rx", 4)
      .attr("fill", (d) => getNodeColor(d, tagColorMap))
      .attr("opacity", 0.15)
      .attr("stroke", (d) => getNodeColor(d, tagColorMap))
      .attr("stroke-width", 1);

    // Project nodes: circles
    node.filter((d) => !d.isTagNode).append("circle")
      .attr("r", (d) => 6 + Math.min(d.linkCount * 1.5, 8))
      .attr("fill", (d) => getNodeColor(d, tagColorMap))
      .attr("stroke", bgColor)
      .attr("stroke-width", 1.5);

    // Labels
    node.append("text")
      .text((d) => d.title)
      .attr("dx", (d) => d.isTagNode ? 0 : 14)
      .attr("dy", (d) => d.isTagNode ? 3 : 4)
      .attr("text-anchor", (d) => d.isTagNode ? "middle" : "start")
      .attr("font-size", (d) => d.isTagNode ? "10px" : "11px")
      .attr("font-weight", (d) => d.isTagNode ? "600" : "400")
      .attr("fill", (d) => d.isTagNode ? getNodeColor(d, tagColorMap) : textColor)
      .attr("font-family", "var(--font-ui), sans-serif");

    // Tooltip
    const tooltip = svg.append("g").style("display", "none");
    const tooltipBg = tooltip.append("rect").attr("rx", 4).attr("fill", bgColor).attr("stroke", edgeColor).attr("stroke-width", 1);
    const tooltipText = tooltip.append("text").attr("fill", textColor).attr("font-size", "10px").attr("font-family", "var(--font-ui), sans-serif");

    // Hover
    node.on("mouseenter", function (_event, d) {
      if (d.isTagNode) return;
      const connected = new Set<string>();
      connected.add(d.id);
      graphData.edges.forEach((e) => {
        const src = typeof e.source === "string" ? e.source : (e.source as any).id;
        const tgt = typeof e.target === "string" ? e.target : (e.target as any).id;
        if (src === d.id) connected.add(tgt);
        if (tgt === d.id) connected.add(src);
      });
      node.attr("opacity", (n) => connected.has(n.id) ? 1 : 0.1);
      link.attr("opacity", (l) => {
        const src = typeof l.source === "string" ? l.source : (l.source as any).id;
        const tgt = typeof l.target === "string" ? l.target : (l.target as any).id;
        return src === d.id || tgt === d.id ? 0.7 : 0.03;
      });

      const lines = [d.status];
      if (d.clients.length) lines.push(d.clients.join(", "));
      if (d.linkCount > 0) lines.push(`${d.linkCount} connections`);
      tooltipText.selectAll("tspan").remove();
      lines.forEach((line, i) => {
        tooltipText.append("tspan").attr("x", 8).attr("dy", i === 0 ? 14 : 13).text(line);
      });
      const bbox = tooltipText.node()?.getBBox();
      if (bbox) tooltipBg.attr("width", bbox.width + 16).attr("height", bbox.height + 10).attr("y", bbox.y - 4);
      tooltip.attr("transform", `translate(${(d.x || 0) + 20}, ${(d.y || 0) - 10})`).style("display", null);
    }).on("mouseleave", function () {
      node.attr("opacity", (d) => d.dimmed ? 0.2 : 1);
      link.attr("opacity", (l: any) => l.type === "tag" || l.type === "cluster" ? 0.25 : 0.5);
      tooltip.style("display", "none");
    });

    // Tick
    simulation.on("tick", () => {
      link
        .attr("x1", (d: any) => d.source.x)
        .attr("y1", (d: any) => d.source.y)
        .attr("x2", (d: any) => d.target.x)
        .attr("y2", (d: any) => d.target.y);
      node.attr("transform", (d) => `translate(${d.x},${d.y})`);
    });

    // Zoom
    const zoomBehavior = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.2, 4])
      .on("zoom", (event) => g.attr("transform", event.transform));
    svg.call(zoomBehavior);

    function fitToView() {
      const bounds = g.node()?.getBBox();
      if (!bounds || bounds.width === 0) return;
      const pad = 40;
      const scale = Math.min(width / (bounds.width + pad * 2), height / (bounds.height + pad * 2), 1.5);
      const tx = (width - bounds.width * scale) / 2 - bounds.x * scale;
      const ty = (height - bounds.height * scale) / 2 - bounds.y * scale;
      svg.transition().duration(500).call(zoomBehavior.transform, d3.zoomIdentity.translate(tx, ty).scale(scale));
    }

    simulation.on("end", fitToView);
    const handleFit = () => fitToView();
    window.addEventListener("graph:fit", handleFit);

    return () => {
      simulation.stop();
      window.removeEventListener("graph:fit", handleFit);
    };
  }, [graphData, tagColorMap, openProject, layout]);

  return <svg ref={svgRef} className="w-full h-full" style={{ width: "100%", height: "100%" }} />;
}
