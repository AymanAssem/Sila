"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Chip, Dialog, Field, Input, Segmented, Select } from "./ui";
import { currentWorld, useMe, useOp } from "@/lib/hooks";
import * as ops from "@/lib/ops";
import { useToast } from "./providers";
import { canSeePerson, getPerson, type Relation } from "@/lib/demo/logic";
import type { Gender, Person } from "@/lib/model";

const RELATIONS: Relation[] = ["father", "mother", "brother", "sister", "husband", "wife", "son", "daughter", "friend", "colleague"];
const GENDERED: Partial<Record<Relation, Gender>> = {
  father: "male",
  mother: "female",
  brother: "male",
  sister: "female",
  husband: "male",
  wife: "female",
  son: "male",
  daughter: "female",
};

function AddRelativeForm({
  onClose,
  anchorId,
  candidates,
  onAdded,
}: {
  onClose: () => void;
  anchorId?: string;
  candidates: Person[];
  onAdded?: (p: Person) => void;
}) {
  const t = useTranslations("add");
  const tr = useTranslations("relation");
  const tc = useTranslations("common");
  const run = useOp();
  const toast = useToast();
  const { w, accountId, person: me } = useMe();
  const [anchor, setAnchor] = useState(anchorId ?? me?.id ?? "");
  const [relation, setRelation] = useState<Relation>("father");
  const [name, setName] = useState("");
  const [gender, setGender] = useState<Gender>("male");
  const [year, setYear] = useState("");
  const [minor, setMinor] = useState(false);


  const isChild = relation === "son" || relation === "daughter";
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const by = year ? Number(year) : null;
    const res = await run(ops.addRelative, [
      {
        anchorPersonId: anchor,
        relation,
        displayName: name,
        gender: GENDERED[relation] ?? gender,
        birthYear: by && by > 1880 ? by : null,
        isMinor: isChild && minor,
      },
    ]);
    const after = currentWorld();
    const p = res.ok && after ? getPerson(after, res.value) : undefined;
    if (p && after) {
      const pending = after.relationships.some((r) => (r.personA === p.id || r.personB === p.id) && r.status === "pending");
      toast(t(pending ? "addedPending" : "added", { name: p.displayName }));
      onAdded?.(p);
      onClose();
    }
  };

  const options = [me, ...candidates.filter((c) => c.id !== me?.id && !c.isMinor)].filter(
    (p): p is Person => !!p && !!w && !!accountId && canSeePerson(w, accountId, p.id),
  );

  return (
      <form onSubmit={submit} className="space-y-4">
        <Field label={t("relativeOf")} htmlFor="anchor">
          <Select id="anchor" value={anchor} onChange={(e) => setAnchor(e.target.value)}>
            {options.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id === me?.id ? `${tc("you")} (${p.displayName})` : p.displayName}
              </option>
            ))}
          </Select>
        </Field>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">{t("relation")}</legend>
          <div className="flex flex-wrap gap-2">
            {RELATIONS.map((r) => (
              <Chip key={r} selected={relation === r} onClick={() => setRelation(r)}>
                {tr(r)}
              </Chip>
            ))}
          </div>
        </fieldset>
        <Field label={t("name")} htmlFor="rname">
          <Input id="rname" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </Field>
        {!GENDERED[relation] && (
          <Field label={t("gender")}>
            <Segmented
              label={t("gender")}
              value={gender}
              onChange={setGender}
              options={[
                { value: "male", label: tc("male") },
                { value: "female", label: tc("female") },
              ]}
            />
          </Field>
        )}
        <Field label={`${t("birthYear")} (${tc("optional")})`} htmlFor="ryear">
          <Input id="ryear" inputMode="numeric" dir="ltr" value={year} onChange={(e) => setYear(e.target.value.replace(/\D/g, "").slice(0, 4))} />
        </Field>
        {isChild && (
          <label className="flex min-h-11 items-center gap-3 rounded-xl bg-surface-2/70 px-3 text-sm">
            <input type="checkbox" className="size-5" checked={minor} onChange={(e) => setMinor(e.target.checked)} />
            <span className="font-semibold">{t("minor")}</span>
          </label>
        )}
        <div className="flex gap-2 pt-1">
          <Button type="submit" className="flex-1" disabled={!name.trim()}>
            {tc("add")}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            {tc("cancel")}
          </Button>
        </div>
      </form>
  );
}

export function AddRelativeDialog(props: {
  open: boolean;
  onClose: () => void;
  anchorId?: string;
  candidates: Person[];
  onAdded?: (p: Person) => void;
}) {
  const t = useTranslations("add");
  return (
    <Dialog open={props.open} onClose={props.onClose} title={t("title")}>
      {props.open && <AddRelativeForm onClose={props.onClose} anchorId={props.anchorId} candidates={props.candidates} onAdded={props.onAdded} />}
    </Dialog>
  );
}
