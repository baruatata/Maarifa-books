import AdminEmailResetForm from "@/app/components/AdminEmailResetForm";
export default async function AdminResetPasswordPage({searchParams}:{searchParams:Promise<{token?:string}>}){const params=await searchParams;return <AdminEmailResetForm token={params.token||""}/>;}
