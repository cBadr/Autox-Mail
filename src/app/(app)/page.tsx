import { prisma } from "@/lib/db";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Mail, Users, Send, Activity } from "lucide-react";
import { DashboardLive } from "./dashboard-live";

export default async function DashboardPage() {
  const [accounts, contacts, campaigns, sent24h] = await Promise.all([
    prisma.emailAccount.count(),
    prisma.contact.count(),
    prisma.campaign.count(),
    prisma.sendLog.count({ where: { sentAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }, success: true } }),
  ]);

  const stats = [
    { label: "Email Accounts", value: accounts, icon: Mail },
    { label: "Contacts", value: contacts, icon: Users },
    { label: "Campaigns", value: campaigns, icon: Send },
    { label: "Sent (24h)", value: sent24h, icon: Activity },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground">Overview of your email marketing operations.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">{s.label}</CardTitle>
                <Icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{s.value.toLocaleString()}</div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      <DashboardLive />
    </div>
  );
}
