"use client";

import { useState } from "react";
import { Check, ChevronDown, Copy, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import BottomSheet from "@/components/ui/BottomSheet";
import OptionsSheet, { SheetOption } from "@/components/ui/OptionsSheet";
import { createSplit, deleteSplit, duplicateSplit, updateSplit } from "@/api/services/split.service";
import { flushOutbox, queueWrite } from "@/api/offline/sync";
import { getErrorMessage } from "@/api/config/api.config";
import { useFeedback } from "@/hooks/useFeedback";
import { Split } from "@/types/split.types";

const NAME_MAX = 100;

interface SplitSwitcherProps {
    splits: Split[];
    active: Split | null;
    /** Appelé après chaque modification ; `workoutsChanged` si la liste des séances affichées change. */
    onChange: (workoutsChanged: boolean) => Promise<void> | void;
}

const plural = (n: number) => `${n} séance${n > 1 ? "s" : ""}`;

/** Pastille « Split ▾ » + panneau : changer de split, en créer, renommer, dupliquer, supprimer. */
export default function SplitSwitcher({ splits, active, onChange }: SplitSwitcherProps) {
    const { confirm, alert, prompt, toast } = useFeedback();
    const [open, setOpen] = useState(false);
    const [target, setTarget] = useState<Split | null>(null);

    const run = async (action: () => Promise<unknown>, fallback: string, workoutsChanged: boolean, success?: string) => {
        try {
            await action();
            await onChange(workoutsChanged);
            if (success) toast(success);
        } catch (err) {
            alert(getErrorMessage(err, fallback), "Erreur");
        }
    };

    const activate = (split: Split) => {
        setOpen(false);
        if (split.is_active) return;
        // Envoyé en arrière-plan : fonctionne aussi sans réseau (séances du split préchargées).
        run(
            async () => {
                queueWrite({ type: "activate-split", splitId: split.id, payload: { is_active: true } });
                await flushOutbox();
            },
            "Impossible de changer de split",
            true
        );
    };

    const create = async () => {
        setOpen(false);
        const name = await prompt({ title: "Nouveau split", message: "Il devient ton split actif.", placeholder: "Ex. Upper / Lower", confirmLabel: "Créer", maxLength: NAME_MAX });
        if (!name?.trim()) return;
        run(() => createSplit({ name: name.trim(), is_active: true }), "Impossible de créer le split", true);
    };

    const rename = async (split: Split) => {
        const name = await prompt({ title: "Renommer le split", message: "Nouveau nom du split.", defaultValue: split.name, confirmLabel: "Renommer", maxLength: NAME_MAX });
        if (!name?.trim() || name.trim() === split.name) return;
        run(() => updateSplit(split.id, { name: name.trim() }), "Impossible de renommer le split", false);
    };

    const duplicate = async (split: Split) => {
        const name = await prompt({
            title: "Dupliquer le split",
            message: "Les séances sont copiées, sans l'historique.",
            defaultValue: `${split.name} (copie)`,
            confirmLabel: "Dupliquer",
            maxLength: NAME_MAX,
        });
        if (!name?.trim()) return;
        run(() => duplicateSplit(split.id, name.trim()), "Impossible de dupliquer le split", false, "Split dupliqué");
    };

    const remove = async (split: Split) => {
        const ok = await confirm({
            title: `Supprimer « ${split.name} » ?`,
            message: `${plural(split.workout_count)} et leur historique seront supprimés définitivement.`,
            confirmLabel: "Supprimer",
            destructive: true,
        });
        if (!ok) return;
        run(() => deleteSplit(split.id), "Impossible de supprimer le split", split.is_active, "Split supprimé");
    };

    const options: SheetOption[] = target
        ? [
              { label: "Renommer", icon: Pencil, onSelect: () => rename(target) },
              { label: "Dupliquer", icon: Copy, onSelect: () => duplicate(target) },
              ...(splits.length > 1 ? [{ label: "Supprimer", icon: Trash2, destructive: true, onSelect: () => remove(target) }] : []),
          ]
        : [];

    return (
        <>
            <button type="button" className="split-switch" onClick={() => setOpen(true)} aria-haspopup="dialog">
                <span className="split-switch__name">{active?.name ?? "Split"}</span>
                <ChevronDown size={16} aria-hidden="true" />
            </button>

            <BottomSheet open={open} onClose={() => setOpen(false)} title="Mes splits">
                <ul className="split-list">
                    {splits.map((split) => (
                        <li key={split.id} className={`split-list__item ${split.is_active ? "split-list__item--active" : ""}`}>
                            <button type="button" className="split-list__main" onClick={() => activate(split)} aria-pressed={split.is_active}>
                                <span className="split-list__name">{split.name}</span>
                                <span className="split-list__meta">{plural(split.workout_count)}</span>
                            </button>
                            {split.is_active && <Check className="split-list__check" size={20} aria-label="Split actif" />}
                            <button
                                type="button"
                                className="split-list__more"
                                onClick={() => {
                                    setOpen(false);
                                    setTarget(split);
                                }}
                                aria-label={`Options de ${split.name}`}
                            >
                                <MoreHorizontal size={20} />
                            </button>
                        </li>
                    ))}
                </ul>
                <button type="button" className="btn btn--secondary" onClick={create}>
                    <Plus size={18} aria-hidden="true" />
                    Nouveau split
                </button>
            </BottomSheet>

            <OptionsSheet open={target !== null} onClose={() => setTarget(null)} title={target?.name} options={options} />
        </>
    );
}
