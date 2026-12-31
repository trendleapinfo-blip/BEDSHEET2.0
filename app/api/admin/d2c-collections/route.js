import { NextResponse } from "next/server";
import { verifyAdmin } from "@/lib/adminAuth";
import dbConnect from "@/lib/db";
import D2CCollection from "@/models/D2CCollection";
import { readGroups, originalGroups, validGroup } from "@/lib/d2cCollections";

function reply(data, status=200) {
  return NextResponse.json(data, {status,headers:{"Cache-Control":"private, no-store"}});
}
const fail = (error, status) => reply({error},status);

async function handle(request, op) {
  try {
    if (!await verifyAdmin()) return fail("Forbidden.",403);
    await dbConnect();
    if (op==="read") return reply({collections:await readGroups()});
    if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))
      return fail("JSON is required.",415);
    const body = await request.json().catch(()=>null);
    const row = validGroup(body);
    if (!row) return fail("Check the name, key, image path, visibility and sort order.",400);
    const id = body.id.trim();
    const builtin = originalGroups.some(g=>g.id===id);
    if (op==="create") {
      if (builtin) return fail("This key already exists.",409);
      await D2CCollection.create({...row, _id:id, revision:1});
    } else {
      const revision = body.revision;
      if (!Number.isSafeInteger(revision) || revision<0) return fail("Invalid version.",400);
      if (builtin && revision===0) {
        await D2CCollection.create({...row,_id:id,revision:1});
      } else {
        const saved = await D2CCollection.findOneAndUpdate(
          {_id:id, revision}, {$set:row,$inc:{revision:1}}, {new:true, runValidators:true}
        );
        if (!saved) return fail("Collection changed. Refresh and retry.",409);
      }
    }
    return reply({success:true,collections:await readGroups()},op==="create"?201:200);
  } catch(error) {
    if (error?.code===11000) return fail("Key already exists or was updated. Refresh and retry.",409);
    return fail("Could not load or save collections.",500);
  }
}

export async function GET(request) { return handle(request,"read"); }
export async function POST(request) { return handle(request,"create"); }
export async function PATCH(request) { return handle(request,"edit"); }
