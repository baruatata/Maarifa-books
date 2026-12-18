import { AuthModal } from "@/components/auth-modal";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string; next?: string }> }) {
  const params = await searchParams;
  return <AuthModal error={params.error} success={params.success} next={params.next} />;
}
