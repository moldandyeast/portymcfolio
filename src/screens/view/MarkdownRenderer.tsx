import { useMemo } from "react";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import rehypeReact from "rehype-react";
import { createElement, Fragment } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { useAppStore } from "../../store";
import { LinkCard } from "./LinkCard";

interface Props {
  markdown: string;
  vaultPath: string;
  projectName: string;
}

function ProjectLink({ href, children }: { href?: string; children?: React.ReactNode }) {
  const openProject = useAppStore((s) => s.openProject);

  if (href?.startsWith("../")) {
    const folderName = href.replace("../", "");
    const projects = useAppStore.getState().projects;
    const target = projects.find((p) => p.folder_name === folderName);
    const isBroken = !target;
    return (
      <button
        onClick={() => !isBroken && openProject(folderName, "view")}
        className={`inline-flex text-[12px] px-2 py-0.5 rounded-full mx-0.5 ${
          isBroken
            ? "bg-[#2e1e1e] text-[#cf6f6f] cursor-default"
            : "bg-[#252530] text-[#8888cf] hover:bg-[#303040] cursor-pointer"
        }`}
      >
        {target?.title || folderName}
        {isBroken && " ⚠"}
      </button>
    );
  }

  // If the link text IS the URL (standalone link), render as a rich card
  const childText = typeof children === "string" ? children :
    Array.isArray(children) ? children.join("") : "";
  if (href?.startsWith("http") && (childText === href || childText === "")) {
    return <LinkCard url={href} />;
  }

  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-accent underline hover:opacity-80">
      {children}
    </a>
  );
}

export function MarkdownRenderer({ markdown: md, vaultPath, projectName }: Props) {
  const content = useMemo(() => {
    try {
      const result = unified()
        .use(remarkParse)
        .use(remarkRehype, { allowDangerousHtml: true })
        .use(rehypeReact, {
          createElement,
          Fragment,
          components: {
            a: (props: Record<string, unknown>) => createElement(ProjectLink, props as { href?: string; children?: React.ReactNode }),
            img: (props: Record<string, unknown>) => {
              const src = props.src as string;
              const resolvedSrc = src && !src.startsWith("http")
                ? convertFileSrc(`${vaultPath}/${projectName}/${src}`)
                : src;
              return createElement("img", {
                ...props,
                src: resolvedSrc,
                className: "rounded-lg max-w-full my-4",
                loading: "lazy",
              });
            },
          },
        })
        .processSync(md);
      return result.result;
    } catch (err) {
      console.error("Markdown render error:", err);
      return createElement("pre", { className: "text-red-400" }, String(md));
    }
  }, [md, vaultPath, projectName]);

  return <div className="prose-custom">{content}</div>;
}
