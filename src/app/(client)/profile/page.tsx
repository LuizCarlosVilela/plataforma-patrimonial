import { ActionForm } from "@/components/forms/action-form";
import { MaskedInput } from "@/components/forms/masked-input";
import { fieldClass } from "@/lib/form";
import { getPrisma } from "@/lib/prisma";
import { saveProfile } from "@/server/actions/profile";
import { requireUser } from "@/server/auth/session";

export default async function ProfilePage() {
  const user = await requireUser();
  const p = await getPrisma().user.findUniqueOrThrow({
    where: { id: user.id },
    select: { name: true, email: true, cpf: true, phone: true, birthDate: true, occupation: true, maritalStatus: true },
  });
  const label = "text-xs text-slate-400 block";

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-white">Meu perfil</h1>
      <p className="text-sm text-slate-400">{p.email}. Apenas o nome é obrigatório.</p>
      <ActionForm action={saveProfile} submitLabel="Salvar perfil" testId="profile-form">
        <label className={label}>Nome<input name="name" defaultValue={p.name} required maxLength={100} className={fieldClass} /></label>
        <label className={label}>CPF<MaskedInput mask="cpf" name="cpf" defaultValue={p.cpf ?? ""} className={fieldClass} /></label>
        <label className={label}>Celular<MaskedInput mask="phone" name="phone" defaultValue={p.phone ?? ""} className={fieldClass} /></label>
        <label className={label}>Data de nascimento<input name="birthDate" type="date" defaultValue={p.birthDate?.toISOString().slice(0, 10) ?? ""} className={fieldClass} /></label>
        <label className={label}>Profissão<input name="occupation" defaultValue={p.occupation ?? ""} maxLength={80} className={fieldClass} /></label>
        <label className={label}>
          Estado civil
          <select name="maritalStatus" defaultValue={p.maritalStatus ?? ""} className={fieldClass}>
            <option value="">Não informado</option>
            {["Solteiro(a)", "Casado(a)", "União estável", "Divorciado(a)", "Viúvo(a)"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </ActionForm>
    </div>
  );
}
