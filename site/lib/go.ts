import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

/** Redirect after a mutation, refreshing layouts too (nav counts like "Cart (3)"). */
export function go(path: string): never {
  revalidatePath("/", "layout");
  redirect(path);
}
