import type { Metadata } from "next";
import { SendNotificationForm } from "@/components/SendNotificationForm";

export const metadata: Metadata = { title: "Notifications" };

// The numbers are loaded inside the form (a Server Action), so this page needs no database access itself.
export default function NotificationsPage() {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
        <p className="mt-1 text-sm text-muted">
          Send a push alert to everyone who allowed alerts on the site. A new game that you publish
          is announced automatically, one time.
        </p>
      </div>
      <SendNotificationForm />
    </div>
  );
}
