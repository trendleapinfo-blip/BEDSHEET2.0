"use client";

import React, { useEffect, useState } from "react";

const endpoint = "/api/admin/d2c-collections";
const input = "mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900 disabled:bg-slate-100";
const button = "rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50";
const primary = "rounded-lg bg-teal-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-900 disabled:opacity-50";

async function fetchRows(options) {
  const r = await fetch(endpoint, {cache:"no-store", ...options});
  const result = await r.json();
  if (!r.ok || !Array.isArray(result.collections)) throw Error(result.error || "Could not load collections.");
  return result.collections;
}

export function useAdminGroups() {
  const [rows, setRows] = useState([]);
  const [problem, setProblem] = useState("");
  const [refreshId, setRefreshId] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setProblem("");
    fetchRows({signal:controller.signal}).then(data=>{
      if (!controller.signal.aborted) setRows(data);
    }).catch(e=>{
      if (!controller.signal.aborted) setProblem(e.message);
    });
    return ()=>controller.abort();
  },[refreshId]);
  return {rows, setRows, problem, retry:()=>setRefreshId(id=>id+1)};
}

export function GroupField({rows, form, setForm}) {
  const id = form.collection || "anime";
  return (
    <label className="block text-xs font-semibold text-slate-700">Collection
      <select className={input} value={id} required disabled={!rows.length}
        onChange={event=>{
          const g=rows.find(row=>row.id===event.target.value);
          if (g) setForm(prev=>({...prev,collection:g.id,collectionLabel:g.label}));
        }}>
        {!rows.some(g=>g.id===id) && <option value={id}>{form.collectionLabel || id}</option>}
        {rows.map(g=><option key={g.id} value={g.id}>{g.label}{g.visible?"":" (hidden)"}</option>)}
      </select>
    </label>
  );
}

export function GroupOptions({rows, problem}) {
  return <>
    {rows.map(g=><option key={g.id} value={g.id}>{g.label}{g.visible?"":" (hidden)"}</option>)}
    {problem && <option disabled>Unable to load collections</option>}
  </>;
}

const makeKey = label => label.trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,60).replace(/-+$/,"");

export default function D2CCollections({groups, products}) {
  const {rows,setRows,problem,retry}=groups;
  const [draft,setDraft]=useState(null);
  const [message,setMessage]=useState("");
  const [saving,setSaving]=useState(false);
  const editing = draft?.revision !== undefined;
  const count = id => products.filter(p=>!p.isArchived && (p.collection ?? "anime")===id).length;
  const update = fields => setDraft(prev=>({...prev,...fields}));
  function start(row) {
    setMessage("");
    setDraft(row || {label:"",id:"",image:"",description:"",rank:Math.min(9999,Math.max(0,...rows.map(g=>g.rank))+10),visible:true});
  }
  async function save(event) {
    event.preventDefault();
    if (saving) return;
    const prev=rows.find(g=>g.id===draft.id);
    if (editing && prev?.visible && !draft.visible && count(draft.id)>0 &&
        !window.confirm("Hide this collection and its products from shoppers? Stock and past orders will stay unchanged.")) return;
    setSaving(true);
    setMessage("");
    try {
      const next=await fetchRows({method:editing?"PATCH":"POST", headers:{"Content-Type":"application/json"},body:JSON.stringify(draft)});
      setRows(next);
      setDraft(null);
      setMessage(editing
        ? "Collection saved. Reload the storefront to see changes."
        : "Collection created. Select it in Add Product or Edit, then save the product.");
    } catch(err) {
      setMessage(err.message || "Unable to save collection.");
    } finally { setSaving(false); }
  }
  return (
    <details className="rounded-2xl border border-slate-200 bg-white p-4 text-slate-900">
      <summary className="cursor-pointer py-1 font-bold">Manage collections</summary>
      <p className="my-3 text-sm text-slate-600">Only visible collections with published products appear as tabs. Hiding a collection also hides its products and blocks new checkouts for them.</p>
      {problem && <div role="alert">{problem} <button type="button" className={button} onClick={retry}>Retry</button></div>}
      {!problem && !rows.length && <p role="status">Loading collections…</p>}
      {!draft && rows.length>0 && <>
        <div className="mb-4 divide-y divide-slate-100">
          {rows.map(g=><div key={g.id} className="flex flex-wrap items-center gap-3 py-3">
            {g.image && <img src={g.image} alt="" width={48} height={48} className="h-12 w-12 rounded-lg object-cover" />}
            <div className="min-w-0 flex-1 break-words">
              <strong>{g.label}</strong>
              <p className="text-xs text-slate-600">{g.id} · Order {g.rank} · Products {count(g.id)}</p>
            </div>
            <span className={g.visible?"text-sm text-teal-800":"text-sm text-slate-600"}>{g.visible?"Visible":"Hidden"}</span>
            <button type="button" className={button} aria-label={"Edit "+g.label} onClick={()=>start(g)}>Edit</button>
          </div>)}
        </div>
        <button type="button" className={primary} onClick={()=>start(null)}>+ Add collection</button>
      </>}
      {draft && <form onSubmit={save}>
        <fieldset disabled={saving} className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Collection name
            <input className={input} required maxLength={80} placeholder="Checkerboard" value={draft.label}
              onChange={e=>update(editing?{label:e.target.value}:{label:e.target.value,id:makeKey(e.target.value)})} />
          </label>
          <label className="text-sm">Permanent key
            <input className={input} required maxLength={60} pattern="[a-z0-9]+(-[a-z0-9]+)*" readOnly={editing} value={draft.id}
              title="Lowercase letters, numbers and hyphens" onChange={e=>update({id:e.target.value})} />
          </label>
          <label className="text-sm">Image path (optional)
            <input className={input} maxLength={300} placeholder="/products/checkerboard.png" value={draft.image} onChange={e=>update({image:e.target.value})} />
          </label>
          <label className="text-sm">Display order
            <input className={input} type="number" min={0} max={9999} step={1} required value={draft.rank} onChange={e=>update({rank:e.target.value===""?"":Number(e.target.value)})} />
          </label>
          <label className="text-sm sm:col-span-2">Description (optional)
            <textarea className={input} rows={2} maxLength={500} value={draft.description} onChange={e=>update({description:e.target.value})}/>
          </label>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={draft.visible} onChange={e=>update({visible:e.target.checked})}/> Visible on storefront
          </label>
          <div className="flex flex-wrap gap-3 sm:col-span-2">
            <button className={primary} type="submit">{saving?"Saving…":"Save collection"}</button>
            <button type="button" className={button} onClick={()=>{setDraft(null);setMessage("");}}>Cancel</button>
          </div>
        </fieldset>
      </form>}
      {message && <p role="status" className="mt-3 text-sm">{message}</p>}
    </details>
  );
}
