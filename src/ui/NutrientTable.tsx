import type { Nutrients } from '../db/types';
import { one } from '../domain/portion';

interface Props {
  head: string;
  values: Nutrients & { fiber?: number };
  missing?: boolean;
  norm?: Nutrients;
}

export function NutrientTable({ head, values, missing, norm }: Props) {
  const rows = [
    ['Калории, ккал', 'calories'], ['Белки, г', 'protein'], ['Жиры, г', 'fat'], ['Углеводы, г', 'carbs'],
  ] as const;
  return (
    <table>
      <thead>
        <tr><th></th><th>{head}</th>{norm && <th>Норма</th>}</tr>
      </thead>
      <tbody>
        {rows.map(([label, key]) => (
          <tr key={key}>
            <th>{label}</th>
            <td>{key === 'calories' ? Math.round(values[key]) : one(values[key])}</td>
            {norm && <td>{norm[key]}</td>}
          </tr>
        ))}
        <tr>
          <th>Клетчатка, г</th>
          <td>{missing || values.fiber === undefined ? 'не указана' : one(values.fiber)}</td>
          {norm && <td></td>}
        </tr>
      </tbody>
    </table>
  );
}
