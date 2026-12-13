import Link from "next/link";
import { Suspense } from "react";
import { AdminTitle, Table, Td } from "@/components/admin-ui";
import { Badge } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { VerifiedMark } from "@/components/avatar";
import { Chip } from "@/components/ui";
import { roleLabels, roles } from "@/lib/rbac";
import { assignMentorAction, setUserPlanAction, setUserRoleAction } from "@/modules/admin/actions";
import { listUsers } from "@/modules/admin/queries";

export const metadata = { title: "Users and plans" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const selectCls = "min-h-9 rounded-md border border-line bg-paper px-2 text-sm";
const btnCls = "min-h-9 rounded-md border border-ink px-2.5 text-xs font-semibold hover:bg-mist";

export default function AdminUsers(props: Props) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-card bg-paper" aria-busy />}>
      <Users {...props} />
    </Suspense>
  );
}

async function Users({ searchParams }: Props) {
  const me = await requireUser("manage_users", "/admin/users");
  const [all, sp] = await Promise.all([listUsers(), searchParams]);
  const mentors = all.filter((u) => u.role === "MENTOR" || u.role === "INSTRUCTOR" || u.role === "ADMIN");
  const filter = typeof sp.filter === "string" ? sp.filter : "all";
  const list = all.filter((u) =>
    filter === "requests" ? !!u.planRequestedAt : filter === "teachers" ? u.role !== "STUDENT" : filter === "students" ? u.role === "STUDENT" : true,
  );
  const requests = all.filter((u) => u.planRequestedAt).length;

  return (
    <>
      <AdminTitle title="Users and plans" intro="Least privilege: give people only the role they need. Switch plans here after payment is arranged." />
      <div className="mb-4 flex flex-wrap gap-2">
        <Chip href="/admin/users" active={filter === "all"}>
          Everyone ({all.length})
        </Chip>
        <Chip href="/admin/users?filter=teachers" active={filter === "teachers"}>
          Teachers
        </Chip>
        <Chip href="/admin/users?filter=students" active={filter === "students"}>
          Students
        </Chip>
        <Chip href="/admin/users?filter=requests" active={filter === "requests"}>
          Upgrade requests ({requests})
        </Chip>
      </div>
      {sp.error === "self" && (
        <p role="alert" className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-800">
          You can&apos;t change your own role. Ask another admin.
        </p>
      )}
      <Table head={["User", "Role", "Plan", "Mentor", "Joined"]}>
        {list.map((u) => (
          <tr key={u.id}>
            <Td>
              <span className="flex items-center gap-1 font-semibold">
                {u.name} <VerifiedMark verified={u.verifiedAt} />
              </span>
              <span className="block text-xs text-subtle">{u.email}</span>
              {u.organisation && <span className="block text-xs text-subtle">Institution: {u.organisation}</span>}
              {u.id !== me.id && (
                <Link
                  href={`/dashboard/messages/new?q=${encodeURIComponent(u.email)}&to=${u.id}#contact-${u.id}`}
                  className="mt-1 inline-block text-xs font-semibold text-brand-ink underline"
                >
                  Message
                </Link>
              )}
            </Td>
            <Td>
              {u.id === me.id ? (
                <Badge tone="dark">{roleLabels[u.role]} (you)</Badge>
              ) : (
                <form action={setUserRoleAction} className="flex gap-1">
                  <input type="hidden" name="id" value={u.id} />
                  <label htmlFor={`role-${u.id}`} className="sr-only">
                    Role for {u.name}
                  </label>
                  <select id={`role-${u.id}`} name="role" defaultValue={u.role} className={selectCls}>
                    {roles.map((r) => (
                      <option key={r} value={r}>
                        {roleLabels[r]}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className={btnCls}>
                    Set
                  </button>
                </form>
              )}
            </Td>
            <Td>
              <form action={setUserPlanAction} className="flex gap-1">
                <input type="hidden" name="id" value={u.id} />
                <label htmlFor={`plan-${u.id}`} className="sr-only">
                  Plan for {u.name}
                </label>
                <select id={`plan-${u.id}`} name="plan" defaultValue={u.plan} className={selectCls}>
                  <option value="FREE">Free</option>
                  <option value="PRO">Pro</option>
                </select>
                <button type="submit" className={btnCls}>
                  Set
                </button>
              </form>
              {u.planRequestedAt && (
                <Badge className="mt-1">Asked to upgrade {u.planRequestedAt.toLocaleDateString("en-GB")}</Badge>
              )}
            </Td>
            <Td>
              {u.role === "STUDENT" ? (
                <form action={assignMentorAction} className="flex gap-1">
                  <input type="hidden" name="studentId" value={u.id} />
                  <label htmlFor={`mentor-${u.id}`} className="sr-only">
                    Mentor for {u.name}
                  </label>
                  <select id={`mentor-${u.id}`} name="mentorId" defaultValue={u.mentorId ?? ""} className={selectCls}>
                    <option value="">None</option>
                    {mentors.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className={btnCls}>
                    Assign
                  </button>
                </form>
              ) : (
                <span className="text-subtle">—</span>
              )}
            </Td>
            <Td>{u.createdAt.toLocaleDateString("en-GB")}</Td>
          </tr>
        ))}
      </Table>
    </>
  );
}
