import {redirect} from "next/navigation";
import {readSession} from "@/lib/session";
import RecoveryPhoneForm from "./RecoveryPhoneForm";
export default async function AdminRecoveryPhonePage(){const session=await readSession();if(!session||session.role!=="admin")redirect("/admin/ingia");return <RecoveryPhoneForm/>;}
