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
  History,
  Globe,
  Sparkles,
  CheckCircle2,
  LayoutGrid,
  Send,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/AppProviders";
import { apiRequest, formatRelativeDate } from "@/lib/api";
import type {
  BlueprintDetail,
  BlueprintEdgePayload,
  BlueprintNodePayload,
  BlueprintVersion,
  MatchResult,
} from "@/lib/types";

type FrameworkNodeData = {
  label: string;
  description: string;
  category: string;
  participationMode: "open" | "invite_only" | "assigned";
  participationStatus: "proposed" | "invited" | "applied" | "accepted" | "declined";
  linkedBusinessId?: string | null;
  participantName: string;
  participantEmail: string;
  requiredCapability: string;
};

type EdgeData = {
  relationshipType: BlueprintEdgePayload["relationship_type"];
};

type Snapshot = {
  name: string;
  nodes: Node<FrameworkNodeData>[];
  edges: Edge<EdgeData>[];
};

const HISTORY_LIMIT = 100;
const LOCAL_DRAFT_KEY = "seva-framework-draft";

function stripNode(n: Node<FrameworkNodeData>): Node<FrameworkNodeData> {
  return {
    id: n.id,
    type: n.type,
    position: { x: n.position.x, y: n.position.y },
    data: { ...n.data },
  };
}

function stripEdge(e: Edge<EdgeData>): Edge<EdgeData> {
  return {
    id: e.id,
    source: e.source,
    target: e.target,
    label: e.label,
    animated: e.animated,
    style: e.style,
    data: e.data ? { ...e.data } : undefined,
  };
}

function BusinessNode({ data, selected }: NodeProps<Node<FrameworkNodeData>>) {
  return (
    <div className={`framework-node business-node ${selected ? "node-selected" : ""}`}>
      <Handle type="target" position={Position.Top} />
      <div className="node-heading">
        <div className="node-icon">
          <Building2 size={17} />
        </div>
        <span>BUSINESS</span>
      </div>
      <strong>{data.label}</strong>
      <p>{data.description || "Business participant"}</p>
      {data.requiredCapability && (
        <small className="individual-participant-status">Need: {data.requiredCapability}</small>
      )}
      {data.participationStatus && data.participationStatus !== "proposed" && (
        <small className="individual-participant-status">
          {data.participationStatus === "accepted"
            ? `Confirmed: ${data.participantName || "Business"}`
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
        <div className="node-icon">
          <UserRound size={17} />
        </div>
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
        <div className="node-icon">
          <Wrench size={17} />
        </div>
        <span>SERVICE</span>
      </div>
      <strong>{data.label}</strong>
      <p>{data.description || "Required service"}</p>
      {data.requiredCapability && (
        <small className="individual-participant-status">{data.requiredCapability}</small>
      )}
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

function ResourceNode({ data, selected }: NodeProps<Node<FrameworkNodeData>>) {
  return (
    <div className={`framework-node resource-node ${selected ? "node-selected" : ""}`}>
      <Handle type="target" position={Position.Top} />
      <div className="node-heading">
        <div className="node-icon">
          <Package size={17} />
        </div>
        <span>RESOURCE</span>
      </div>
      <strong>{data.label}</strong>
      <p>{data.description || "Required resource"}</p>
      {data.requiredCapability && (
        <small className="individual-participant-status">{data.requiredCapability}</small>
      )}
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
}

function ProposedNode({ data, selected }: NodeProps<Node<FrameworkNodeData>>) {
  return (
    <div className={`framework-node proposed-node ${selected ? "node-selected" : ""}`}>
      <Handle type="target" position={Position.Top} />
      <div className="node-heading">
        <div className="node-icon">
          <Lightbulb size={17} />
        </div>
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

const defaultNodes: Node<FrameworkNodeData>[] = [
  {
    id: "business-1",
    type: "business",
    position: { x: 300, y: 80 },
    data: {
      label: "Clothing Business",
      description: "Main entrepreneurial concept",
      category: "business",
      participationMode: "open",
      participationStatus: "proposed",
      participantName: "",
      participantEmail: "",
      requiredCapability: "",
    },
  },
  {
    id: "service-1",
    type: "service",
    position: { x: 60, y: 290 },
    data: {
      label: "Fabric Sourcing",
      description: "Source quality cotton fabrics",
      category: "service",
      participationMode: "open",
      participationStatus: "proposed",
      participantName: "",
      participantEmail: "",
      requiredCapability: "Cotton Fabric",
    },
  },
  {
    id: "business-2",
    type: "business",
    position: { x: 320, y: 290 },
    data: {
      label: "Tailoring Unit",
      description: "Garment manufacturing",
      category: "business",
      participationMode: "open",
      participationStatus: "proposed",
      participantName: "",
      participantEmail: "",
      requiredCapability: "Garment Tailoring",
    },
  },
  {
    id: "resource-1",
    type: "resource",
    position: { x: 580, y: 290 },
    data: {
      label: "Packaging",
      description: "Eco-friendly packaging materials",
      category: "resource",
      participationMode: "open",
      participationStatus: "proposed",
      participantName: "",
      participantEmail: "",
      requiredCapability: "Eco Packaging Boxes",
    },
  },
];

const defaultEdges: Edge<EdgeData>[] = [
  {
    id: "e1",
    source: "business-1",
    target: "service-1",
    label: "sources",
    animated: true,
    style: { stroke: "#286B50", strokeWidth: 2 },
    data: { relationshipType: "depends_on" },
  },
  {
    id: "e2",
    source: "business-1",
    target: "business-2",
    label: "manufactures",
    animated: true,
    style: { stroke: "#286B50", strokeWidth: 2 },
    data: { relationshipType: "collaborates_with" },
  },
  {
    id: "e3",
    source: "business-2",
    target: "resource-1",
    label: "packed with",
    animated: true,
    style: { stroke: "#286B50", strokeWidth: 2 },
    data: { relationshipType: "depends_on" },
  },
];

function toFlowNodes(raw: BlueprintNodePayload[]): Node<FrameworkNodeData>[] {
  return raw.map((n) => ({
    id: n.id,
    type: n.type,
    position: { x: n.position_x, y: n.position_y },
    data: {
      label: n.label,
      description: n.description || "",
      category: n.type,
      participationMode: n.participation_mode || "open",
      participationStatus: n.participation_status || "proposed",
      linkedBusinessId: n.linked_business_id || null,
      participantName: n.participant_name || "",
      participantEmail: n.participant_email || "",
      requiredCapability: n.required_capability || "",
    },
  }));
}

function toFlowEdges(raw: BlueprintEdgePayload[]): Edge<EdgeData>[] {
  return raw.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    label: e.label || e.relationship_type.replaceAll("_", " "),
    animated: true,
    style: { stroke: "#286B50", strokeWidth: 2 },
    data: { relationshipType: e.relationship_type },
  }));
}

function toApiNodes(flowNodes: Node<FrameworkNodeData>[]): BlueprintNodePayload[] {
  return flowNodes.map((n) => ({
    id: n.id,
    type: (n.type as BlueprintNodePayload["type"]) || "proposed",
    position_x: Math.round(n.position.x),
    position_y: Math.round(n.position.y),
    label: n.data.label.trim() || "Untitled module",
    description: n.data.description || "",
    participation_mode: n.data.participationMode || "open",
    participation_status: n.data.participationStatus || "proposed",
    linked_business_id: n.data.linkedBusinessId || null,
    participant_name: n.data.participantName || "",
    participant_email: n.data.participantEmail || "",
    required_capability: n.data.requiredCapability || "",
    metadata: {},
  }));
}

function toApiEdges(flowEdges: Edge<EdgeData>[]): BlueprintEdgePayload[] {
  return flowEdges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    relationship_type: e.data?.relationshipType || "depends_on",
    label: typeof e.label === "string" ? e.label : "",
    metadata: {},
  }));
}

export function BlueprintBuilder({
  initialBlueprint,
}: {
  initialBlueprint?: BlueprintDetail;
}) {
  const router = useRouter();
  const { user } = useAuth();

  const startNodes = initialBlueprint ? toFlowNodes(initialBlueprint.nodes) : defaultNodes;
  const startEdges = initialBlueprint ? toFlowEdges(initialBlueprint.edges) : defaultEdges;
  const startName = initialBlueprint?.title || "Untitled framework";

  const [blueprint, setBlueprint] = useState<BlueprintDetail | null>(initialBlueprint || null);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<FrameworkNodeData>>(startNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge<EdgeData>>(startEdges);
  const [frameworkName, setFrameworkName] = useState(startName);
  const [frameworkDesc, setFrameworkDesc] = useState(initialBlueprint?.description || "");
  const [frameworkCategory, setFrameworkCategory] = useState(
    initialBlueprint?.category || "Manufacturing"
  );
  const [selectedNode, setSelectedNode] = useState<string | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);

  const [saved, setSaved] = useState(Boolean(initialBlueprint));
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error" | "info"; text: string } | null>(null);

  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  // Modals
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [versions, setVersions] = useState<BlueprintVersion[]>([]);
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishVisibility, setPublishVisibility] = useState<BlueprintDetail["visibility"]>(
    initialBlueprint?.visibility || "private"
  );
  const [commitMessage, setCommitMessage] = useState("");
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [insightsData, setInsightsData] = useState<{
    insights: string[];
    node_suggestions: Array<{
      node_id: string;
      node_label: string;
      required_capability: string;
      matches: MatchResult[];
    }>;
  } | null>(null);
  const [applyOpen, setApplyOpen] = useState(false);
  const [applyMessage, setApplyMessage] = useState("");
  const [validationWarnings, setValidationWarnings] = useState<string[] | null>(null);

  const historyRef = useRef<{ past: Snapshot[]; present: Snapshot; future: Snapshot[] }>({
    past: [],
    present: {
      name: startName,
      nodes: startNodes.map(stripNode),
      edges: startEdges.map(stripEdge),
    },
    future: [],
  });
  const restoringRef = useRef(false);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<Snapshot | null>(null);

  const isReadOnly = Boolean(
    blueprint && !["owner", "admin", "editor"].includes(blueprint.user_role)
  );
  const isOwner = Boolean(blueprint && blueprint.user_role === "owner");

  const syncHistoryFlags = useCallback(() => {
    setCanUndo(historyRef.current.past.length > 0);
    setCanRedo(historyRef.current.future.length > 0);
  }, []);

  const pushHistory = useCallback(
    (snapshot: Snapshot) => {
      const h = historyRef.current;
      if (JSON.stringify(snapshot) === JSON.stringify(h.present)) return;
      historyRef.current = {
        past: [...h.past, h.present].slice(-HISTORY_LIMIT),
        present: snapshot,
        future: [],
      };
      syncHistoryFlags();
    },
    [syncHistoryFlags]
  );

  // Track edits in memory without triggering cascading effect errors
  useEffect(() => {
    if (isDraggingRef.current) return;
    const snap: Snapshot = {
      name: frameworkName,
      nodes: nodes.map(stripNode),
      edges: edges.map(stripEdge),
    };
    if (restoringRef.current) {
      historyRef.current.present = snap;
      restoringRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      pushHistory(snap);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [frameworkName, nodes, edges, pushHistory]);

  const undo = useCallback(() => {
    const h = historyRef.current;
    if (h.past.length === 0) return;
    const prev = h.past[h.past.length - 1];
    historyRef.current = {
      past: h.past.slice(0, -1),
      present: prev,
      future: [h.present, ...h.future],
    };
    restoringRef.current = true;
    setFrameworkName(prev.name);
    setNodes(prev.nodes);
    setEdges(prev.edges);
    setSelectedNode(null);
    setSelectedEdge(null);
    setSaved(false);
    syncHistoryFlags();
  }, [setNodes, setEdges, syncHistoryFlags]);

  const redo = useCallback(() => {
    const h = historyRef.current;
    if (h.future.length === 0) return;
    const next = h.future[0];
    historyRef.current = {
      past: [...h.past, h.present].slice(-HISTORY_LIMIT),
      present: next,
      future: h.future.slice(1),
    };
    restoringRef.current = true;
    setFrameworkName(next.name);
    setNodes(next.nodes);
    setEdges(next.edges);
    setSelectedNode(null);
    setSelectedEdge(null);
    setSaved(false);
    syncHistoryFlags();
  }, [setNodes, setEdges, syncHistoryFlags]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }
      if (e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [undo, redo]);

  const onConnect = useCallback(
    (connection: Connection) => {
      if (isReadOnly) return;
      if (connection.source === connection.target) {
        setFeedback({ kind: "error", text: "A module cannot connect to itself." });
        return;
      }
      setEdges((curr) =>
        addEdge(
          {
            ...connection,
            id: `e-${Date.now()}`,
            label: "depends on",
            animated: true,
            style: { stroke: "#286B50", strokeWidth: 2 },
            data: { relationshipType: "depends_on" },
          },
          curr
        )
      );
      setSaved(false);
    },
    [isReadOnly, setEdges]
  );

  const addNode = (type: keyof typeof nodeTypes) => {
    if (isReadOnly) return;
    const id = `${type}-${Date.now()}`;
    const labels: Record<string, string> = {
      business: "New business",
      individual: "New role",
      service: "New service",
      resource: "New resource",
      proposed: "Proposed component",
    };
    const col = nodes.length % 3;
    const row = Math.floor(nodes.length / 3);
    setNodes((curr) => [
      ...curr,
      {
        id,
        type,
        position: { x: 80 + col * 260, y: 100 + row * 190 },
        data: {
          label: labels[type],
          description: "",
          category: type,
          participationMode: "open",
          participationStatus: "proposed",
          participantName: "",
          participantEmail: "",
          requiredCapability: "",
        },
      },
    ]);
    setSelectedNode(id);
    setSelectedEdge(null);
    setMobileInspectorOpen(true);
    setSaved(false);
  };

  const updateSelectedNode = (patch: Partial<FrameworkNodeData>) => {
    if (!selectedNode || isReadOnly) return;
    setNodes((curr) =>
      curr.map((n) => (n.id === selectedNode ? { ...n, data: { ...n.data, ...patch } } : n))
    );
    setSaved(false);
  };

  const updateSelectedEdge = (
    relationshipType: BlueprintEdgePayload["relationship_type"],
    label?: string
  ) => {
    if (!selectedEdge || isReadOnly) return;
    setEdges((curr) =>
      curr.map((e) =>
        e.id === selectedEdge
          ? {
              ...e,
              label: label !== undefined ? label : relationshipType.replaceAll("_", " "),
              data: { relationshipType },
            }
          : e
      )
    );
    setSaved(false);
  };

  const deleteSelected = () => {
    if (isReadOnly) return;
    if (selectedNode) {
      setNodes((curr) => curr.filter((n) => n.id !== selectedNode));
      setEdges((curr) =>
        curr.filter((e) => e.source !== selectedNode && e.target !== selectedNode)
      );
      setSelectedNode(null);
      setSaved(false);
    } else if (selectedEdge) {
      setEdges((curr) => curr.filter((e) => e.id !== selectedEdge));
      setSelectedEdge(null);
      setSaved(false);
    }
  };

  const autoLayout = () => {
    if (isReadOnly) return;
    setNodes((curr) =>
      curr.map((n, idx) => ({
        ...n,
        position: { x: 80 + (idx % 3) * 260, y: 90 + Math.floor(idx / 3) * 195 },
      }))
    );
    setSaved(false);
  };

  const exportDraft = () => {
    const content = JSON.stringify(
      {
        title: frameworkName,
        description: frameworkDesc,
        category: frameworkCategory,
        nodes: toApiNodes(nodes),
        edges: toApiEdges(edges),
      },
      null,
      2
    );
    const blob = new Blob([content], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${frameworkName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "seva-framework"}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const loadLocalDraft = () => {
    const raw = localStorage.getItem(LOCAL_DRAFT_KEY);
    if (!raw) {
      setFeedback({ kind: "info", text: "No locally saved browser draft found." });
      return;
    }
    try {
      const draft = JSON.parse(raw);
      if (draft.name) setFrameworkName(draft.name);
      if (Array.isArray(draft.nodes)) {
        setNodes(
          draft.nodes.map((n: Node<Partial<FrameworkNodeData>>) => ({
            ...n,
            data: {
              label: n.data?.label || "Module",
              description: n.data?.description || "",
              category: n.data?.category || String(n.type || "proposed"),
              participationMode: n.data?.participationMode || "open",
              participationStatus: n.data?.participationStatus || "proposed",
              participantName: n.data?.participantName || "",
              participantEmail: n.data?.participantEmail || "",
              requiredCapability: n.data?.requiredCapability || "",
              linkedBusinessId: n.data?.linkedBusinessId || null,
            },
          }))
        );
      }
      if (Array.isArray(draft.edges)) setEdges(draft.edges);
      setFeedback({ kind: "info", text: "Browser draft loaded." });
    } catch {
      setFeedback({ kind: "error", text: "Could not read saved browser draft." });
    }
  };

  const handleSave = async () => {
    setFeedback(null);
    setSaving(true);
    try {
      if (!user) {
        localStorage.setItem(
          LOCAL_DRAFT_KEY,
          JSON.stringify({
            name: frameworkName,
            nodes,
            edges,
            savedAt: new Date().toISOString(),
          })
        );
        setSaved(true);
        setFeedback({
          kind: "info",
          text: "Saved locally in this browser. Sign in to save to database with version history.",
        });
        return;
      }

      if (!blueprint) {
        const created = await apiRequest<BlueprintDetail>("/api/blueprints", {
          method: "POST",
          body: JSON.stringify({
            title: frameworkName.trim() || "Untitled framework",
            description: frameworkDesc,
            category: frameworkCategory,
            visibility: "private",
            nodes: toApiNodes(nodes),
            edges: toApiEdges(edges),
          }),
        });
        setBlueprint(created);
        setSaved(true);
        setFeedback({ kind: "success", text: "Blueprint created and saved (v1)." });
        router.replace(`/frameworks/${created.id}`);
      } else {
        const updated = await apiRequest<BlueprintDetail>(`/api/blueprints/${blueprint.id}/graph`, {
          method: "PUT",
          body: JSON.stringify({
            title: frameworkName.trim() || "Untitled framework",
            description: frameworkDesc,
            category: frameworkCategory,
            nodes: toApiNodes(nodes),
            edges: toApiEdges(edges),
            commit_message: commitMessage.trim() || `Saved revision v${blueprint.current_version_number + 1}`,
          }),
        });
        setBlueprint(updated);
        setCommitMessage("");
        setSaved(true);
        setFeedback({
          kind: "success",
          text: `Saved revision v${updated.current_version_number} to immutable version history.`,
        });
      }
    } catch (err) {
      setFeedback({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not save blueprint.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleValidate = async () => {
    if (!blueprint) {
      const localWarnings: string[] = [];
      const connected = new Set<string>();
      edges.forEach((e) => {
        connected.add(e.source);
        connected.add(e.target);
      });
      nodes.forEach((n) => {
        if (nodes.length > 1 && !connected.has(n.id))
          localWarnings.push(`'${n.data.label}' is not connected to any other module.`);
        if (!n.data.description.trim())
          localWarnings.push(`'${n.data.label}' is missing a description.`);
      });
      setValidationWarnings(localWarnings);
      return;
    }
    try {
      const res = await apiRequest<{ warnings: Array<{ message: string }> }>(
        `/api/blueprints/${blueprint.id}/validate`,
        { method: "POST" }
      );
      setValidationWarnings(res.warnings.map((w) => w.message));
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Validation failed." });
    }
  };

  const sendInvitation = async () => {
    const node = nodes.find((n) => n.id === selectedNode);
    if (!node || !node.data.participantEmail.trim()) {
      setFeedback({ kind: "error", text: "Enter a participant email address first." });
      return;
    }
    if (!blueprint || !user) {
      setFeedback({
        kind: "info",
        text: "Save this blueprint while signed in to send real server-backed invitations.",
      });
      return;
    }
    try {
      await apiRequest(`/api/blueprints/${blueprint.id}/invitations`, {
        method: "POST",
        body: JSON.stringify({
          invitee_email: node.data.participantEmail.trim(),
          node_key: node.id,
          proposed_role: "collaborator",
          message: `Invited to participate as '${node.data.label}' in ${frameworkName}.`,
        }),
      });
      updateSelectedNode({ participationStatus: "invited" });
      setFeedback({
        kind: "success",
        text: `Invitation sent to ${node.data.participantEmail}. They must explicitly accept before gaining access.`,
      });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Invitation failed." });
    }
  };

  const openVersions = async () => {
    if (!blueprint) return;
    try {
      const data = await apiRequest<BlueprintVersion[]>(`/api/blueprints/${blueprint.id}/versions`);
      setVersions(data);
      setVersionsOpen(true);
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Could not load versions." });
    }
  };

  const restoreVersion = async (versionId: string) => {
    if (!blueprint) return;
    try {
      const updated = await apiRequest<BlueprintDetail>(
        `/api/blueprints/${blueprint.id}/versions/${versionId}/restore`,
        { method: "POST" }
      );
      setBlueprint(updated);
      setFrameworkName(updated.title);
      setNodes(toFlowNodes(updated.nodes));
      setEdges(toFlowEdges(updated.edges));
      setVersionsOpen(false);
      setSaved(true);
      setFeedback({
        kind: "success",
        text: `Restored into new revision v${updated.current_version_number} (history preserved).`,
      });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Restore failed." });
    }
  };

  const handlePublish = async () => {
    if (!blueprint) return;
    try {
      const updated = await apiRequest<BlueprintDetail>(`/api/blueprints/${blueprint.id}/publish`, {
        method: "POST",
        body: JSON.stringify({
          visibility: publishVisibility,
          commit_message: commitMessage.trim() || "Published framework revision",
        }),
      });
      setBlueprint((prev) => (prev ? { ...prev, ...updated } : null));
      setPublishOpen(false);
      setCommitMessage("");
      setFeedback({
        kind: "success",
        text: `Blueprint published (${updated.visibility.replaceAll("_", " ")}) at v${updated.current_version_number}.`,
      });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Publish failed." });
    }
  };

  const openInsights = async () => {
    if (!blueprint) {
      setFeedback({ kind: "info", text: "Save the blueprint first to run compatibility matching & insights." });
      return;
    }
    try {
      const data = await apiRequest<{
        insights: string[];
        node_suggestions: Array<{
          node_id: string;
          node_label: string;
          required_capability: string;
          matches: MatchResult[];
        }>;
      }>(`/api/matching/blueprints/${blueprint.id}`);
      setInsightsData(data);
      setInsightsOpen(true);
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Could not load insights." });
    }
  };

  const submitApplication = async () => {
    if (!blueprint || !user) {
      router.push("/login");
      return;
    }
    try {
      await apiRequest(`/api/blueprints/${blueprint.id}/apply`, {
        method: "POST",
        body: JSON.stringify({ message: applyMessage.trim() || "Interested in collaborating." }),
      });
      setApplyOpen(false);
      setApplyMessage("");
      setFeedback({
        kind: "success",
        text: "Participation application submitted for owner approval.",
      });
    } catch (err) {
      setFeedback({ kind: "error", text: err instanceof Error ? err.message : "Application failed." });
    }
  };

  const selected = nodes.find((n) => n.id === selectedNode) || null;
  const edgeSelected = edges.find((e) => e.id === selectedEdge) || null;

  return (
    <main className="builder-shell">
      <header className="builder-topbar">
        <Link href={blueprint ? "/frameworks" : "/"} className="builder-back">
          <ArrowLeft size={18} /> {blueprint ? "Frameworks" : "Dashboard"}
        </Link>

        <div className="builder-title-area">
          <span className="builder-document-icon">
            <Settings2 size={17} />
          </span>
          <input
            className="framework-name-input"
            value={frameworkName}
            disabled={isReadOnly}
            onChange={(e) => {
              setFrameworkName(e.target.value);
              setSaved(false);
            }}
            aria-label="Framework name"
          />
          <span className="draft-badge">
            {blueprint
              ? `${blueprint.visibility.replaceAll("_", " ").toUpperCase()} · v${blueprint.current_version_number}`
              : user
                ? "NEW DRAFT"
                : "LOCAL DRAFT"}
          </span>
        </div>

        <div className="builder-actions">
          {!isReadOnly && (
            <>
              <button
                className="builder-secondary"
                onClick={undo}
                disabled={!canUndo}
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
              >
                <Undo2 size={15} />
              </button>
              <button
                className="builder-secondary"
                onClick={redo}
                disabled={!canRedo}
                title="Redo (Ctrl+Shift+Z)"
                aria-label="Redo"
              >
                <Redo2 size={15} />
              </button>
              <button className="builder-secondary" onClick={autoLayout} title="Auto-arrange nodes">
                <LayoutGrid size={15} />
              </button>
            </>
          )}

          {blueprint && (
            <>
              <button className="builder-secondary" onClick={openInsights}>
                <Sparkles size={15} /> Match
              </button>
              <button className="builder-secondary" onClick={openVersions}>
                <History size={15} /> History
              </button>
            </>
          )}

          <button className="builder-secondary" onClick={exportDraft} title="Export JSON">
            <Download size={15} /> Export
          </button>

          {!blueprint && (
            <button className="builder-secondary" onClick={loadLocalDraft} title="Load browser draft">
              Load
            </button>
          )}

          {isOwner && (
            <button className="builder-secondary" onClick={() => setPublishOpen(true)}>
              <Globe size={15} /> Publish
            </button>
          )}

          {isReadOnly && blueprint?.visibility === "public_proposal" && (
            <button className="builder-primary" onClick={() => setApplyOpen(true)}>
              <Send size={15} /> Request to join
            </button>
          )}

          {!isReadOnly && (
            <button className="builder-primary" onClick={handleSave} disabled={saving}>
              <Save size={15} /> {saving ? "Saving..." : saved ? "Saved" : "Save"}
            </button>
          )}

          <button
            className="builder-secondary mobile-inspector-toggle"
            onClick={() => setMobileInspectorOpen((o) => !o)}
          >
            <Settings2 size={15} /> Inspector
          </button>
        </div>
      </header>

      {feedback && (
        <div className={`builder-banner ${feedback.kind === "error" ? "alert-error" : ""}`}>
          <span>{feedback.text}</span>
          <button
            className="text-button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {validationWarnings !== null && (
        <div className="builder-banner">
          <span>
            {validationWarnings.length === 0
              ? "Validation passed: all modules are connected and documented."
              : `Validation notes (${validationWarnings.length}): ${validationWarnings.join(" · ")}`}
          </span>
          <button className="text-button" onClick={() => setValidationWarnings(null)}>
            Dismiss
          </button>
        </div>
      )}

      <div className="builder-workspace">
        <aside className="node-palette">
          <div className="palette-heading">
            <span>ELEMENTS</span>
            <small>{isReadOnly ? "READ-ONLY VIEW" : "ADD TO FRAMEWORK"}</small>
          </div>

          <div className="palette-group">
            <div className="palette-label">PARTICIPANTS</div>
            <button className="palette-button" disabled={isReadOnly} onClick={() => addNode("business")}>
              <span className="palette-icon business-color"><Building2 size={17} /></span>
              <span><strong>Business</strong><small>Existing business</small></span>
              <Plus size={16} />
            </button>
            <button className="palette-button" disabled={isReadOnly} onClick={() => addNode("individual")}>
              <span className="palette-icon individual-color"><UserRound size={17} /></span>
              <span><strong>Individual</strong><small>People and roles</small></span>
              <Plus size={16} />
            </button>
          </div>

          <div className="palette-group">
            <div className="palette-label">COMPONENTS</div>
            <button className="palette-button" disabled={isReadOnly} onClick={() => addNode("service")}>
              <span className="palette-icon service-color"><Wrench size={17} /></span>
              <span><strong>Service</strong><small>Required service</small></span>
              <Plus size={16} />
            </button>
            <button className="palette-button" disabled={isReadOnly} onClick={() => addNode("resource")}>
              <span className="palette-icon resource-color"><Package size={17} /></span>
              <span><strong>Resource</strong><small>Materials and assets</small></span>
              <Plus size={16} />
            </button>
            <button className="palette-button" disabled={isReadOnly} onClick={() => addNode("proposed")}>
              <span className="palette-icon proposed-color"><Lightbulb size={17} /></span>
              <span><strong>Proposed node</strong><small>Not yet established</small></span>
              <Plus size={16} />
            </button>
          </div>

          <button className="secondary-compact" onClick={handleValidate} style={{ marginBottom: 12 }}>
            <CheckCircle2 size={14} /> Check structure
          </button>

          <div className="palette-tip">
            <Lightbulb size={16} />
            <strong>Role: {blueprint ? blueprint.user_role : "Creator"}</strong>
            <p>
              {user
                ? "Changes create immutable Git-style revisions. Private drafts stay hidden until published."
                : "Sign in to save blueprints to your account and collaborate securely."}
            </p>
          </div>
        </aside>

        <section className="canvas-section">
          <div className="canvas-toolbar">
            <div>
              <strong>Framework canvas</strong>
              <span>{nodes.length} elements · {edges.length} connections</span>
            </div>
            <div className="canvas-hint">
              {isReadOnly ? "Viewing published proposal" : "Drag nodes · Connect handles · Click edge to edit"}
            </div>
          </div>

          <div className="flow-canvas">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              nodesDraggable={!isReadOnly}
              nodesConnectable={!isReadOnly}
              elementsSelectable
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeDragStart={() => {
                isDraggingRef.current = true;
                dragStartRef.current = {
                  name: frameworkName,
                  nodes: nodes.map(stripNode),
                  edges: edges.map(stripEdge),
                };
              }}
              onNodeDragStop={(_, __, finalNodes) => {
                const start = dragStartRef.current;
                isDraggingRef.current = false;
                dragStartRef.current = null;
                if (!start) return;
                pushHistory({
                  name: frameworkName,
                  nodes: finalNodes.map(stripNode),
                  edges: edges.map(stripEdge),
                });
                setSaved(false);
              }}
              onNodeClick={(_, node) => {
                setSelectedNode(node.id);
                setSelectedEdge(null);
              }}
              onEdgeClick={(_, edge) => {
                setSelectedEdge(edge.id);
                setSelectedNode(null);
              }}
              onPaneClick={() => {
                setSelectedNode(null);
                setSelectedEdge(null);
              }}
              fitView
              fitViewOptions={{ padding: 0.25 }}
              deleteKeyCode={isReadOnly ? null : ["Backspace", "Delete"]}
              defaultEdgeOptions={{
                animated: true,
                style: { stroke: "#286B50", strokeWidth: 2 },
              }}
            >
              <Background color="#dfe7df" gap={20} size={1} />
              <Controls />
              <MiniMap nodeStrokeWidth={3} pannable zoomable className="builder-minimap" />
            </ReactFlow>
          </div>
        </section>

        <aside className={`properties-panel ${mobileInspectorOpen ? "properties-mobile-open" : ""}`}>
          <div className="properties-heading">
            <div>
              <span>PROPERTIES</span>
              <small>Configure modules & connections</small>
            </div>
            {(selected || edgeSelected || mobileInspectorOpen) && (
              <button
                className="property-close"
                onClick={() => {
                  setSelectedNode(null);
                  setSelectedEdge(null);
                  setMobileInspectorOpen(false);
                }}
              >
                <X size={17} />
              </button>
            )}
          </div>

          {selected ? (
            <div className="property-form">
              <label>Element type</label>
              <div className="property-type">{selected.type?.toUpperCase()}</div>

              <label htmlFor="node-label">Name</label>
              <input
                id="node-label"
                disabled={isReadOnly}
                value={selected.data.label}
                onChange={(e) => updateSelectedNode({ label: e.target.value })}
              />

              <label htmlFor="node-description">Description</label>
              <textarea
                id="node-description"
                rows={4}
                disabled={isReadOnly}
                value={selected.data.description}
                onChange={(e) => updateSelectedNode({ description: e.target.value })}
                placeholder="Describe this component..."
              />

              <label htmlFor="node-cap">Required capability / resource</label>
              <input
                id="node-cap"
                disabled={isReadOnly}
                value={selected.data.requiredCapability}
                onChange={(e) => updateSelectedNode({ requiredCapability: e.target.value })}
                placeholder="e.g., Cotton Fabric, Packaging"
              />

              {(selected.type === "individual" || selected.type === "business") && (
                <div className="participant-settings">
                  <div className="property-section-heading">
                    <strong>PARTICIPATION</strong>
                    <small>Invited businesses must explicitly accept before gaining access.</small>
                  </div>

                  <label htmlFor="participation-mode">Participation mode</label>
                  <select
                    id="participation-mode"
                    disabled={isReadOnly}
                    value={selected.data.participationMode}
                    onChange={(e) =>
                      updateSelectedNode({
                        participationMode: e.target.value as FrameworkNodeData["participationMode"],
                      })
                    }
                  >
                    <option value="open">Open for applications</option>
                    <option value="invite_only">Invitation only</option>
                    <option value="assigned">Assigned participant</option>
                  </select>

                  <label htmlFor="participant-name">Participant name</label>
                  <input
                    id="participant-name"
                    disabled={isReadOnly}
                    value={selected.data.participantName}
                    onChange={(e) => updateSelectedNode({ participantName: e.target.value })}
                    placeholder="Business or person name"
                  />

                  {!isReadOnly && (
                    <>
                      <label htmlFor="participant-email">Invite by email</label>
                      <input
                        id="participant-email"
                        type="email"
                        value={selected.data.participantEmail}
                        onChange={(e) => updateSelectedNode({ participantEmail: e.target.value })}
                        placeholder="partner@example.com"
                      />
                      <button type="button" className="secondary-compact" onClick={sendInvitation}>
                        <Send size={13} /> Send invitation
                      </button>
                    </>
                  )}

                  <div className="property-note">
                    Current status: <strong>{selected.data.participationStatus.toUpperCase()}</strong>
                  </div>
                </div>
              )}

              {!isReadOnly && (
                <button className="delete-node-button" onClick={deleteSelected}>
                  <Trash2 size={15} /> Remove element
                </button>
              )}
            </div>
          ) : edgeSelected ? (
            <div className="property-form">
              <label>Connection type</label>
              <select
                disabled={isReadOnly}
                value={edgeSelected.data?.relationshipType || "depends_on"}
                onChange={(e) =>
                  updateSelectedEdge(e.target.value as BlueprintEdgePayload["relationship_type"])
                }
              >
                <option value="supplies">Supplies</option>
                <option value="depends_on">Depends on</option>
                <option value="delivers_to">Delivers to</option>
                <option value="collaborates_with">Collaborates with</option>
                <option value="supports">Supports</option>
                <option value="custom">Custom</option>
              </select>

              <label htmlFor="edge-label">Label</label>
              <input
                id="edge-label"
                disabled={isReadOnly}
                value={typeof edgeSelected.label === "string" ? edgeSelected.label : ""}
                onChange={(e) =>
                  updateSelectedEdge(
                    edgeSelected.data?.relationshipType || "depends_on",
                    e.target.value
                  )
                }
              />

              {!isReadOnly && (
                <button className="delete-node-button" onClick={deleteSelected}>
                  <Trash2 size={15} /> Remove connection
                </button>
              )}
            </div>
          ) : (
            <div className="empty-properties">
              <div><Settings2 size={24} /></div>
              <strong>Blueprint details</strong>
              <p>Select a node or edge to edit it, or adjust framework metadata below.</p>
              <div className="form-stack" style={{ width: "100%", textAlign: "left", marginTop: 14 }}>
                <div className="field">
                  <label>Category</label>
                  <input
                    disabled={isReadOnly}
                    value={frameworkCategory}
                    onChange={(e) => {
                      setFrameworkCategory(e.target.value);
                      setSaved(false);
                    }}
                  />
                </div>
                <div className="field">
                  <label>Description</label>
                  <textarea
                    rows={3}
                    disabled={isReadOnly}
                    value={frameworkDesc}
                    onChange={(e) => {
                      setFrameworkDesc(e.target.value);
                      setSaved(false);
                    }}
                  />
                </div>
                {blueprint && !isReadOnly && (
                  <div className="field">
                    <label>Revision note</label>
                    <input
                      value={commitMessage}
                      onChange={(e) => setCommitMessage(e.target.value)}
                      placeholder="What changed in this revision?"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="properties-footer">
            {blueprint
              ? saved
                ? `Saved in database (v${blueprint.current_version_number})`
                : "Unsaved changes"
              : saved
                ? "Draft saved in browser"
                : "Unsaved changes"}
          </div>
        </aside>
      </div>

      {/* Version History Modal */}
      {versionsOpen && (
        <div className="modal-backdrop" onClick={() => setVersionsOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Version History (Immutable)</h3>
              <button className="property-close" onClick={() => setVersionsOpen(false)}>
                <X size={17} />
              </button>
            </div>
            <div className="form-stack">
              {versions.map((v) => (
                <div key={v.id} className="surface-card" style={{ padding: 14 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <strong>
                      v{v.version_number} — {v.commit_message}
                    </strong>
                    {v.is_current_published && <span className="badge badge-green">Published</span>}
                  </div>
                  <p style={{ margin: "6px 0", fontSize: 11, color: "var(--muted)" }}>
                    By {v.author_name} · {formatRelativeDate(v.created_at)}
                  </p>
                  <div className="chip-list">
                    <span className="badge badge-slate">+{Number(v.change_summary.nodes_added || 0)} nodes</span>
                    <span className="badge badge-slate">-{Number(v.change_summary.nodes_removed || 0)} nodes</span>
                    <span className="badge badge-slate">~{Number(v.change_summary.nodes_modified || 0)} modified</span>
                    <span className="badge badge-slate">+{Number(v.change_summary.edges_added || 0)} edges</span>
                  </div>
                  {v.can_restore && v.version_number !== blueprint?.current_version_number && (
                    <button
                      className="secondary-compact"
                      style={{ marginTop: 10 }}
                      onClick={() => restoreVersion(v.id)}
                    >
                      Restore as new revision
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Publish Modal */}
      {publishOpen && (
        <div className="modal-backdrop" onClick={() => setPublishOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Visibility & Publishing</h3>
              <button className="property-close" onClick={() => setPublishOpen(false)}>
                <X size={17} />
              </button>
            </div>
            <div className="form-stack">
              <div className="field">
                <label>Who can view this blueprint?</label>
                <select
                  value={publishVisibility}
                  onChange={(e) => setPublishVisibility(e.target.value as BlueprintDetail["visibility"])}
                >
                  <option value="private">Private (Owner & accepted members only)</option>
                  <option value="invite_only">Invite only</option>
                  <option value="shared_link">Controlled share link</option>
                  <option value="public_proposal">Public proposal (Discoverable on Explore)</option>
                </select>
              </div>
              <div className="field">
                <label>Release note</label>
                <input
                  value={commitMessage}
                  onChange={(e) => setCommitMessage(e.target.value)}
                  placeholder="Describe this published version"
                />
              </div>
              <button className="primary-button" onClick={handlePublish}>
                <Globe size={16} /> Publish revision
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compatibility & Blueprint Insights Modal */}
      {insightsOpen && insightsData && (
        <div className="modal-backdrop" onClick={() => setInsightsOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Compatibility & Missing-Resource Insights</h3>
              <button className="property-close" onClick={() => setInsightsOpen(false)}>
                <X size={17} />
              </button>
            </div>
            <div className="form-stack">
              <div className="alert-banner alert-info" style={{ marginBottom: 0 }}>
                <strong>Structural Insights:</strong>
                <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
                  {insightsData.insights.map((ins, i) => (
                    <li key={i}>{ins}</li>
                  ))}
                </ul>
              </div>
              {insightsData.node_suggestions.map((ns) => (
                <div key={ns.node_id} className="surface-card" style={{ padding: 14 }}>
                  <strong style={{ fontSize: 13 }}>
                    {ns.node_label}{" "}
                    <span className="badge badge-slate">Need: {ns.required_capability}</span>
                  </strong>
                  {ns.matches.length === 0 ? (
                    <p style={{ margin: "8px 0 0", fontSize: 11, color: "var(--muted)" }}>
                      No matching registered businesses found yet for this requirement.
                    </p>
                  ) : (
                    <div className="form-stack" style={{ marginTop: 10, gap: 8 }}>
                      {ns.matches.map((m) => (
                        <div
                          key={m.business_id}
                          style={{
                            padding: 10,
                            border: "1px solid var(--border)",
                            borderRadius: 8,
                            fontSize: 11,
                          }}
                        >
                          <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                            <Link href={`/businesses/${m.business_id}`} style={{ fontWeight: 700, color: "var(--forest)" }}>
                              {m.business_name}
                            </Link>
                            <span className="badge badge-green">{m.score}% match</span>
                          </div>
                          <p style={{ margin: "4px 0 0", color: "var(--muted)" }}>
                            {m.reasons.join(" · ")}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Apply to join modal */}
      {applyOpen && (
        <div className="modal-backdrop" onClick={() => setApplyOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Request to Join Blueprint</h3>
              <button className="property-close" onClick={() => setApplyOpen(false)}>
                <X size={17} />
              </button>
            </div>
            <div className="form-stack">
              <div className="field">
                <label>How can your business contribute?</label>
                <textarea
                  rows={4}
                  value={applyMessage}
                  onChange={(e) => setApplyMessage(e.target.value)}
                  placeholder="Describe your products, capacity, or role..."
                />
              </div>
              <button className="primary-button" onClick={submitApplication}>
                Submit request for owner approval
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
