import { FILTRES, TRIS, type Filtre, type Tri } from '../lib/tri.ts';

type Props = {
    tri: Tri;
    onTriChange: (tri: Tri) => void;
    filtre: Filtre;
    onFiltreChange: (filtre: Filtre) => void;
};

export function Filtres({ tri, onTriChange, filtre, onFiltreChange }: Props) {
    return (
        <div className="filtres">
            <label>
                Trier par
                <select value={tri} onChange={(event) => onTriChange(event.target.value as Tri)}>
                    {TRIS.map(({ valeur, libelle }) => (
                        <option key={valeur} value={valeur}>{libelle}</option>
                    ))}
                </select>
            </label>
            <label>
                Afficher
                <select value={filtre} onChange={(event) => onFiltreChange(event.target.value as Filtre)}>
                    {FILTRES.map(({ valeur, libelle }) => (
                        <option key={valeur} value={valeur}>{libelle}</option>
                    ))}
                </select>
            </label>
        </div>
    );
}
