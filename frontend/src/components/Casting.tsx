import { useEffect, useState } from 'react';
import type { CastMember } from '../types.ts';

type Props = {
    movieId: number;
    // pour les tests
    fetchFn?: (url: string, init?: RequestInit) => Promise<Response>;
};

export function Casting({ movieId, fetchFn = fetch }: Props) {
    const [acteurs, setActeurs] = useState<CastMember[]>([]);

    useEffect(() => {
        let annule = false;

        async function charger() {
            try {
                const response = await fetchFn(`/api/movies/${movieId}/cast`);
                if (!response.ok) {
                    return;
                }
                const data = (await response.json()) as CastMember[];
                if (!annule && Array.isArray(data) && data.length > 0) {
                    setActeurs(data);
                }
            } catch {
            }
        }

        charger();
        return () => {
            annule = true;
        };
    }, [movieId, fetchFn]);

    if (acteurs.length === 0) {
        return null;
    }

    return (
        <section className="casting" aria-labelledby="titre-casting">
            <h3 id="titre-casting">Casting</h3>
            <ul className="casting-liste">
                {acteurs.map((acteur, index) => (
                    <li key={index} className="acteur">
                        {acteur.photoUrl
                            ? <img className="acteur-photo" src={acteur.photoUrl} alt="" loading="lazy" />
                            : <span className="acteur-photo acteur-photo-vide" aria-hidden="true">{acteur.name.charAt(0)}</span>}
                        <span className="acteur-nom">{acteur.name}</span>
                        {acteur.character && <span className="acteur-role">{acteur.character}</span>}
                    </li>
                ))}
            </ul>
        </section>
    );
}
