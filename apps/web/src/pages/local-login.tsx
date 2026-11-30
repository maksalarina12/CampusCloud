import { ArrowRight, GraduationCap, ShieldCheck, BookOpen } from "lucide-react";
import type { User } from "@campuscloud/shared";
import { labels } from "@campuscloud/shared";
import { api, SHARED_DEMO, useAction, useData } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Notice, QueryState } from "../components/ui";
export default function LocalAccounts() {
  const accounts =
      useData<Pick<User, "id" | "displayName" | "role">[]>("/local/accounts"),
    { login } = useAuth();
  const action = useAction(
    (accountId: string) =>
      api<{ token: string; user: User }>("/local/auth", {
        method: "POST",
        body: { accountId },
      }),
    (value) => login(value.token, value.user),
  );
  return (
    <QueryState
      loading={accounts.isLoading}
      error={accounts.error}
      retry={() => accounts.refetch()}
    >
      <div className="account-list">
        {accounts.data
          ?.filter((a) =>
            [
              "student-ayu",
              "lecturer-nadia",
              "admin-sarah",
              ...(SHARED_DEMO ? ["student-rizki"] : []),
            ].includes(a.id),
          )
          .map((a) => {
            const Icon =
              a.role === "Student"
                ? GraduationCap
                : a.role === "Lecturer"
                  ? BookOpen
                  : ShieldCheck;
            return (
              <button
                key={a.id}
                className="account-choice"
                disabled={action.isPending}
                onClick={() => action.mutate(a.id)}
              >
                <span className="account-icon">
                  <Icon size={22} />
                </span>
                <span>
                  <strong>{labels[a.role]}</strong>
                  <small>{a.displayName}</small>
                </span>
                <ArrowRight size={18} />
              </button>
            );
          })}
      </div>
      <Notice error={action.error} />
    </QueryState>
  );
}
