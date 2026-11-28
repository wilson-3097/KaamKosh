/**
 * PLACEHOLDER (step F4). Unit U7 replaces this file: the listening block, the heard card and the
 * reply card of the web voice panel. Props: kind ("listening" | "thinking" | "reply"), look (the
 * replyLook of platform "web" when kind is "reply", else null), onAction(id), onRow(row).
 */
export default function PanelBody({ kind, look }) {
  return (
    <div data-panel-body={kind} data-reply={look?.id ?? ""} style={{ fontSize: "14px" }}>
      {look ? `${look.title}: ${look.line}` : kind}
    </div>
  );
}
