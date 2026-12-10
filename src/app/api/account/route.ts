import { handleAccountDelete } from "@/app/api/account/delete/route";

export async function DELETE() {
  return handleAccountDelete();
}
