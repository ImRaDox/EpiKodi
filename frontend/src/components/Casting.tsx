import { useEffect, useState } from 'react';
import type { CastMember } from '../types.ts';

type Props = {
    movieId: number;
    // pour les tests
    fetchFn?: (url: string, init?: RequestInit) => Promise<Response>;
};

// Le casting d'un film, dans sa fiche. Il est demandé au serveur à l'ouverture de la fiche.
// Tant qu'il n'est pas arrivé, ou s'il n'y en a pas, ou si la demande échoue :
// rien ne s'affiche (la fiche reste utilisable sans casting).
export function Casting({ movieId, fetchFn = fetch }: Props) {
    const [acteurs, setActeurs] = useState<CastMember[]>([]);

    useEffect(() => {
        // Si la fiche se ferme (ou change de film) avant la réponse, on ignore cette réponse.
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
                // pas de casting affiché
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
