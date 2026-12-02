import { cookies } from "next/headers";
import { ActionForm } from "@/components/forms/action-form";
import { HOME_SECTIONS, homeCookieName, parseHomeSections } from "@/lib/home-sections";
import { saveHomeSections } from "@/server/actions/home";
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
  const visible = parseHomeSections((await cookies()).get(homeCookieName(user.id))?.value);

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

      <h2 className="text-lg font-semibold text-white pt-2">Tela inicial</h2>
      <p className="text-sm text-slate-400">Escolha o que aparece no Início. A escolha vale para este aparelho.</p>
      <ActionForm action={saveHomeSections} submitLabel="Salvar tela inicial" testId="home-form">
        {HOME_SECTIONS.map((s) => (
          <label key={s.id} className="flex items-center gap-3 text-sm text-slate-100">
            {/* a key recria a caixa com o valor salvo depois que a action limpa o formulário */}
            <input
              key={String(visible.has(s.id))}
              type="checkbox"
              name={s.id}
              defaultChecked={visible.has(s.id)}
              className="w-4 h-4 accent-[#b08a3e]"
            />
            {s.label}
          </label>
        ))}
      </ActionForm>
    </div>
  );
}
