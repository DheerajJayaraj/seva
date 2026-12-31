"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useEdgesState,
  useNodesState,
  Handle,
  Position,
  type Node,
  type Edge,
  type Connection,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  ArrowLeft,
  Building2,
  UserRound,
  Package,
  Wrench,
  Lightbulb,
  Plus,
  Save,
  Undo2,
  Redo2,
  Trash2,
  Settings2,
  X,
  Download,
} from "lucide-react";
import Link from "next/link";

type ParticipationMode = "open" | "invite_only" | "assigned";
type ParticipationStatus =
  | "proposed"
  | "invited"
  | "applied"
  | "accepted"
  | "declined";

type FrameworkNodeData = {
  label: string;
  description: string;
  category: string;
  participationMode?: ParticipationMode;
  participationStatus?: ParticipationStatus;
  participantName?: string;
  participantEmail?: string;
};

type FrameworkSnapshot = {
  name: string;
  nodes: Node<FrameworkNodeData>[];
  edges: Edge[];
};

type FrameworkHistory = {
  past: FrameworkSnapshot[];
  present: FrameworkSnapshot;
  future: FrameworkSnapshot[];
};

const HISTORY_LIMIT = 100;

function BusinessNode({ data, selected }: NodeProps<Node<FrameworkNodeData>>) {
  return (
    <div className={`framework-node business-node ${selected ? "node-selected" : ""}`}>
      <Handle type="target" position={Position.Top} />
      <div className="node-heading">
        <div className="node-icon"><Building2 size={17} /></div>
        <span>BUSINESS</span>
      </div>
      <strong>{data.label}</strong>
      <p>{data.description || "Business participant"}</p>
      {data.participationStatus && (
        <small className="individual-participant-status">
          {data.participationStatus === "accepted"
            ? `Assigned: ${data.participantName || "Business representative"}`
            : data.participationStatus.toUpperCase()}
        </small>
      )}
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

function IndividualNode({ data, selected }: NodeProps<Node<FrameworkNodeData>>) {
  return (
    <div className={`framework-node individual-node ${selected ? "node-selected" : ""}`}>
      <Handle type="target" position={Position.Top} />
      <div className="node-heading">
        <div className="node-icon"><UserRound size={17} /></div>
        <span>INDIVIDUAL</span>
      </div>
      <strong>{data.label}</strong>
      <p>{data.description || "Individual role"}</p>
      {data.participationStatus && (
        <small className="individual-participant-status">
          {data.participationStatus === "accepted"
            ? `Assigned: ${data.participantName || "Participant"}`
            : data.participationStatus.toUpperCase()}
        </small>
      )}
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

function ServiceNode({ data, selected }: NodeProps<Node<FrameworkNodeData>>) {
  return (
    <div className={`framework-node service-node ${selected ? "node-selected" : ""}`}>
      <Handle type="target" position={Position.Top} />
      <div className="node-heading">
        <div className="node-icon"><Wrench size={17} /></div>
        <span>SERVICE</span>
      </div>
      <strong>{data.label}</strong>
      <p>{data.description || "Required service"}</p>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

function ResourceNode({ data, selected }: NodeProps<Node<FrameworkNodeData>>) {
  return (
    <div className={`framework-node resource-node ${selected ? "node-selected" : ""}`}>
      <Handle type="target" position={Position.Top} />
      <div className="node-heading">
        <div className="node-icon"><Package size={17} /></div>
        <span>RESOURCE</span>
      </div>
      <strong>{data.label}</strong>
      <p>{data.description || "Required resource"}</p>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

function ProposedNode({ data, selected }: NodeProps<Node<FrameworkNodeData>>) {
  return (
    <div className={`framework-node proposed-node ${selected ? "node-selected" : ""}`}>
      <Handle type="target" position={Position.Top} />
      <div className="node-heading">
        <div className="node-icon"><Lightbulb size={17} /></div>
        <span>PROPOSED</span>
      </div>
      <strong>{data.label}</strong>
      <p>{data.description || "Proposed business component"}</p>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

const nodeTypes = {
  business: BusinessNode,
  individual: IndividualNode,
  service: ServiceNode,
  resource: ResourceNode,
  proposed: ProposedNode,
};

const initialNodes: Node<FrameworkNodeData>[] = [
  {
    id: "business-1",
    type: "business",
    position: { x: 330, y: 100 },
    data: {
      label: "Clothing Business",
      description: "Main entrepreneurial concept",
      category: "business",
    },
  },
  {
    id: "service-1",
    type: "service",
    position: { x: 90, y: 330 },
    data: {
      label: "Fabric Sourcing",
      description: "Source quality fabrics",
      category: "service",
    },
  },
  {
    id: "business-2",
    type: "business",
    position: { x: 370, y: 330 },
    data: {
      label: "Tailoring Unit",
      description: "Garment manufacturing",
      category: "business",
    },
  },
  {
    id: "resource-1",
    type: "resource",
    position: { x: 650, y: 330 },
    data: {
      label: "Packaging",
      description: "Product packaging materials",
      category: "resource",
    },
  },
];

const initialEdges: Edge[] = [
  { id: "e1", source: "business-1", target: "service-1", animated: true },
  { id: "e2", source: "business-1", target: "business-2", animated: true },
  { id: "e3", source: "business-2", target: "resource-1", animated: true },
];

export default function FrameworkBuilder() {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [frameworkName, setFrameworkName] = useState("Untitled framework");
  const [saved, setSaved] = useState(false);
  const [, setHistoryVersion] = useState(0);

  const historyRef = useRef<FrameworkHistory>({
    past: [],
    present: {
      name: "Untitled framework",
      nodes: initialNodes,
      edges: initialEdges,
    },
    future: [],
  });

  const restoringHistory = useRef(false);
  const isDraggingNode = useRef(false);
  const dragStartSnapshot = useRef<FrameworkSnapshot | null>(null);

  const selected = nodes.find((node) => node.id === selectedNode);

  // Track complete framework changes privately in browser memory.
  useEffect(() => {
    const current: FrameworkSnapshot = {
      name: frameworkName,
      nodes: nodes.map(({ selected, dragging, resizing, measured, ...node }) => node),
      edges: edges.map(({ selected, ...edge }) => edge),
    };

    if (isDraggingNode.current) {
      return;
    }

    if (restoringHistory.current) {
      historyRef.current.present = current;
      restoringHistory.current = false;
      return;
    }

    const history = historyRef.current;

    if (JSON.stringify(current) === JSON.stringify(history.present)) {
      return;
    }

    historyRef.current = {
      past: [...history.past, history.present].slice(-HISTORY_LIMIT),
      present: current,
      future: [],
    };

    setHistoryVersion((version) => version + 1);
  }, [frameworkName, nodes, edges]);

  const undo = useCallback(() => {
    const history = historyRef.current;

    if (history.past.length === 0) return;

    const previous = history.past[history.past.length - 1];

    historyRef.current = {
      past: history.past.slice(0, -1),
      present: previous,
      future: [history.present, ...history.future],
    };

    restoringHistory.current = true;

    setFrameworkName(previous.name);
    setNodes(previous.nodes);
    setEdges(previous.edges);
    setSelectedNode(null);
    setSaved(false);
    setHistoryVersion((version) => version + 1);
  }, [setNodes, setEdges]);

  const redo = useCallback(() => {
    const history = historyRef.current;

    if (history.future.length === 0) return;

    const next = history.future[0];

    historyRef.current = {
      past: [...history.past, history.present].slice(-HISTORY_LIMIT),
      present: next,
      future: history.future.slice(1),
    };

    restoringHistory.current = true;

    setFrameworkName(next.name);
    setNodes(next.nodes);
    setEdges(next.edges);
    setSelectedNode(null);
    setSaved(false);
    setHistoryVersion((version) => version + 1);
  }, [setNodes, setEdges]);

  // Keyboard shortcuts. Leave native text-field undo behaviour untouched.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;

      const target = event.target as HTMLElement | null;
      const isTextField =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;

      if (isTextField) return;

      if (event.key.toLowerCase() === "z") {
        event.preventDefault();

        if (event.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if (event.key.toLowerCase() === "y") {
        event.preventDefault();
        redo();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [undo, redo]);

  const onConnect = useCallback(
    (connection: Connection) =>
      setEdges((current) =>
        addEdge(
          { ...connection, animated: true, style: { stroke: "#286B50", strokeWidth: 2 } },
          current
        )
      ),
    [setEdges]
  );

  const addNode = (type: keyof typeof nodeTypes) => {
    const id = `${type}-${Date.now()}`;
    const labels: Record<string, string> = {
      business: "New business",
      individual: "New role",
      service: "New service",
      resource: "New resource",
      proposed: "Proposed component",
    };

    const newNode: Node<FrameworkNodeData> = {
      id,
      type,
      position: {
        x: 180 + Math.random() * 300,
        y: 130 + Math.random() * 250,
      },
      data: {
        label: labels[type],
        description: "",
        category: type,
        ...(["individual", "business"].includes(type)
          ? {
              participationMode: "open" as const,
              participationStatus: "proposed" as const,
              participantName: "",
              participantEmail: "",
            }
          : {}),
      },
    };

    setNodes((current) => [...current, newNode]);
    setSelectedNode(id);
    setSaved(false);
  };

  const updateSelected = (
    field:
      | "label"
      | "description"
      | "participationMode"
      | "participationStatus"
      | "participantName"
      | "participantEmail",
    value: string
  ) => {
    setNodes((current) =>
      current.map((node) =>
        node.id === selectedNode
          ? { ...node, data: { ...node.data, [field]: value } }
          : node
      )
    );
    setSaved(false);
  };

  const sendInvitation = () => {
    if (!selected || !["individual", "business"].includes(selected.type || "")) return;

    if (!selected.data.participantEmail?.trim()) {
      window.alert("Enter the participant's email address first.");
      return;
    }

    updateSelected("participationStatus", "invited");
    window.alert("Invitation recorded in this local prototype.");
  };

  const deleteSelected = () => {
    if (!selectedNode) return;
    setNodes((current) => current.filter((node) => node.id !== selectedNode));
    setEdges((current) =>
      current.filter(
        (edge) => edge.source !== selectedNode && edge.target !== selectedNode
      )
    );
    setSelectedNode(null);
    setSaved(false);
  };

  const saveDraft = () => {
    const draft = {
      name: frameworkName,
      nodes,
      edges,
      savedAt: new Date().toISOString(),
    };

    localStorage.setItem("seva-framework-draft", JSON.stringify(draft));
    setSaved(true);
  };

  const loadDraft = () => {
    const raw = localStorage.getItem("seva-framework-draft");
    if (!raw) {
      window.alert("No locally saved draft was found.");
      return;
    }

    try {
      const draft = JSON.parse(raw);
      setFrameworkName(draft.name);
      setNodes(draft.nodes);
      setEdges(draft.edges);
      setSelectedNode(null);
      setSaved(true);
    } catch {
      window.alert("The saved draft could not be read.");
    }
  };

  const exportDraft = () => {
    const content = JSON.stringify(
      { name: frameworkName, nodes, edges },
      null,
      2
    );
    const blob = new Blob([content], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "seva-framework.json";
    link.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    const savedDraft = localStorage.getItem("seva-framework-draft");
    if (!savedDraft) return;

    try {
      const draft = JSON.parse(savedDraft);
      if (draft.name) setFrameworkName(draft.name);
      if (Array.isArray(draft.nodes)) setNodes(draft.nodes);
      if (Array.isArray(draft.edges)) setEdges(draft.edges);
      setSaved(true);
    } catch {
      console.warn("Could not restore the local framework draft.");
    }
  }, [setNodes, setEdges]);

  return (
    <main className="builder-shell">
      <header className="builder-topbar">
        <Link href="/" className="builder-back">
          <ArrowLeft size={18} /> Dashboard
        </Link>

        <div className="builder-title-area">
          <span className="builder-document-icon"><Settings2 size={17} /></span>
          <input
            className="framework-name-input"
            value={frameworkName}
            onChange={(event) => {
              setFrameworkName(event.target.value);
              setSaved(false);
            }}
            aria-label="Framework name"
          />
          <span className="draft-badge">PRIVATE DRAFT</span>
        </div>

        <div className="builder-actions">
          <button
            className="builder-secondary"
            onClick={undo}
            disabled={historyRef.current.past.length === 0}
            title="Undo (Ctrl + Z)"
            aria-label="Undo"
          >
            <Undo2 size={16} /> Undo
          </button>

          <button
            className="builder-secondary"
            onClick={redo}
            disabled={historyRef.current.future.length === 0}
            title="Redo (Ctrl + Shift + Z)"
            aria-label="Redo"
          >
            <Redo2 size={16} /> Redo
          </button>

          <button className="builder-secondary" onClick={loadDraft}>
            <Download size={16} /> Load
          </button>
          <button className="builder-primary" onClick={saveDraft}>
            <Save size={16} /> {saved ? "Saved" : "Save draft"}
          </button>
        </div>
      </header>

      <div className="builder-workspace">
        <aside className="node-palette">
          <div className="palette-heading">
            <span>ELEMENTS</span>
            <small>ADD TO FRAMEWORK</small>
          </div>

          <div className="palette-group">
            <div className="palette-label">PARTICIPANTS</div>
            <button className="palette-button" onClick={() => addNode("business")}>
              <span className="palette-icon business-color"><Building2 size={17} /></span>
              <span><strong>Business</strong><small>Existing business</small></span>
              <Plus size={16} />
            </button>
            <button className="palette-button" onClick={() => addNode("individual")}>
              <span className="palette-icon individual-color"><UserRound size={17} /></span>
              <span><strong>Individual</strong><small>People and roles</small></span>
              <Plus size={16} />
            </button>
          </div>

          <div className="palette-group">
            <div className="palette-label">COMPONENTS</div>
            <button className="palette-button" onClick={() => addNode("service")}>
              <span className="palette-icon service-color"><Wrench size={17} /></span>
              <span><strong>Service</strong><small>Required service</small></span>
              <Plus size={16} />
            </button>
            <button className="palette-button" onClick={() => addNode("resource")}>
              <span className="palette-icon resource-color"><Package size={17} /></span>
              <span><strong>Resource</strong><small>Materials and assets</small></span>
              <Plus size={16} />
            </button>
            <button className="palette-button" onClick={() => addNode("proposed")}>
              <span className="palette-icon proposed-color"><Lightbulb size={17} /></span>
              <span><strong>Proposed node</strong><small>Not yet established</small></span>
              <Plus size={16} />
            </button>
          </div>

          <div className="palette-tip">
            <Lightbulb size={18} />
            <strong>Build your idea</strong>
            <p>Add components to the canvas and connect them to describe how your business structure works.</p>
          </div>
        </aside>

        <section className="canvas-section">
          <div className="canvas-toolbar">
            <div>
              <strong>Framework canvas</strong>
              <span>{nodes.length} elements · {edges.length} connections</span>
            </div>
            <div className="canvas-hint">Drag nodes · Connect handles</div>
          </div>

          <div className="flow-canvas">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeDragStart={() => {
                isDraggingNode.current = true;
                dragStartSnapshot.current = {
                  name: frameworkName,
                  nodes: nodes.map(({ selected, dragging, resizing, measured, ...node }) => node),
                  edges: edges.map(({ selected, ...edge }) => edge),
                };
              }}
              onNodeDragStop={(_, __, finalNodes) => {
                const startSnapshot = dragStartSnapshot.current;

                isDraggingNode.current = false;
                dragStartSnapshot.current = null;

                if (!startSnapshot) return;

                const finalSnapshot: FrameworkSnapshot = {
                  name: frameworkName,
                  nodes: finalNodes.map(({ selected, dragging, resizing, measured, ...node }) => node),
                  edges: edges.map(({ selected, ...edge }) => edge),
                };

                if (JSON.stringify(startSnapshot) === JSON.stringify(finalSnapshot)) {
                  return;
                }

                const history = historyRef.current;

                historyRef.current = {
                  past: [...history.past, history.present].slice(-HISTORY_LIMIT),
                  present: finalSnapshot,
                  future: [],
                };

                setHistoryVersion((version) => version + 1);
                setSaved(false);
              }}
              onNodeClick={(_, node) => setSelectedNode(node.id)}
              onPaneClick={() => setSelectedNode(null)}
              fitView
              fitViewOptions={{ padding: 0.25 }}
              deleteKeyCode={["Backspace", "Delete"]}
              defaultEdgeOptions={{
                animated: true,
                style: { stroke: "#286B50", strokeWidth: 2 },
              }}
            >
              <Background color="#dfe7df" gap={20} size={1} />
              <Controls />
              <MiniMap
                nodeStrokeWidth={3}
                pannable
                zoomable
                className="builder-minimap"
              />
            </ReactFlow>
          </div>
        </section>

        <aside className="properties-panel">
          <div className="properties-heading">
            <div>
              <span>PROPERTIES</span>
              <small>Configure your elements</small>
            </div>
            {selected && (
              <button className="property-close" onClick={() => setSelectedNode(null)}>
                <X size={17} />
              </button>
            )}
          </div>

          {selected ? (
            <div className="property-form">
              <label>Element type</label>
              <div className="property-type">
                {selected.type?.toUpperCase()}
              </div>

              <label htmlFor="node-label">Name</label>
              <input
                id="node-label"
                value={selected.data.label}
                onChange={(event) => updateSelected("label", event.target.value)}
              />

              <label htmlFor="node-description">Description</label>
              <textarea
                id="node-description"
                rows={5}
                value={selected.data.description}
                onChange={(event) =>
                  updateSelected("description", event.target.value)
                }
                placeholder="Describe this component..."
              />

              {(selected.type === "individual" || selected.type === "business") && (
                <div className="participant-settings">
                  <div className="property-section-heading">
                    <strong>PARTICIPATION</strong>
                    <small>
                      {selected.type === "business"
                        ? "Manage the business participating in this framework"
                        : "Manage the person assigned to this role"}
                    </small>
                  </div>

                  <label htmlFor="participation-mode">Participation type</label>
                  <select
                    id="participation-mode"
                    value={selected.data.participationMode || "open"}
                    onChange={(event) =>
                      updateSelected("participationMode", event.target.value)
                    }
                  >
                    <option value="open">Open for applications</option>
                    <option value="invite_only">Invitation only</option>
                    <option value="assigned">
                      {selected.type === "business" ? "Assigned business" : "Assigned individual"}
                    </option>
                  </select>

                  <label htmlFor="participant-name">
                    {selected.type === "business" ? "Business representative" : "Participant name"}
                  </label>
                  <input
                    id="participant-name"
                    value={selected.data.participantName || ""}
                    onChange={(event) =>
                      updateSelected("participantName", event.target.value)
                    }
                    placeholder={selected.type === "business"
                      ? "Name of business representative"
                      : "Name of the individual"}
                  />

                  <label htmlFor="participant-email">Participant email</label>
                  <input
                    id="participant-email"
                    type="email"
                    value={selected.data.participantEmail || ""}
                    onChange={(event) =>
                      updateSelected("participantEmail", event.target.value)
                    }
                    placeholder="person@example.com"
                  />

                  <label htmlFor="participation-status">Participation status</label>
                  <select
                    id="participation-status"
                    value={selected.data.participationStatus || "proposed"}
                    onChange={(event) =>
                      updateSelected("participationStatus", event.target.value)
                    }
                  >
                    <option value="proposed">Proposed</option>
                    <option value="invited">Invited</option>
                    <option value="applied">Applied</option>
                    <option value="accepted">Accepted</option>
                    <option value="declined">Declined</option>
                  </select>

                  <button
                    type="button"
                    className="palette-button"
                    onClick={sendInvitation}
                  >
                    Send invitation
                  </button>

                  <div className="property-note">
                    Invitation status is currently stored locally. No email or
                    platform notification is sent in this prototype.
                  </div>
                </div>
              )}

              <div className="property-note">
                This is a proposed framework component. Adding a node does not mean a business or individual has agreed to participate.
              </div>

              <button className="delete-node-button" onClick={deleteSelected}>
                <Trash2 size={16} /> Remove element
              </button>
            </div>
          ) : (
            <div className="empty-properties">
              <div><Settings2 size={25} /></div>
              <strong>Select an element</strong>
              <p>Choose a node on the canvas to edit its name and description.</p>
            </div>
          )}

          <div className="properties-footer">
            {saved ? "Draft saved in this browser" : "Unsaved changes"}
          </div>
        </aside>
      </div>
    </main>
  );
}







