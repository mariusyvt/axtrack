/** Programme regroupant des séances (PPL, Upper/Lower…). Un seul split est actif à la fois. */
export interface Split {
    id: number;
    user_id: string;
    name: string;
    is_active: boolean;
    created_at: string;
    updated_at: string;
    workout_count: number;
}
