import { validate } from 'class-validator';
import { RegisterDto } from './register.dto';

async function erreursPour(motDePasse: string): Promise<number> {
  const dto = new RegisterDto();
  dto.email = 'test@example.com';
  dto.pseudo = 'testeur';
  dto.motDePasse = motDePasse;
  dto.accepteCgu = true;
  dto.accepteReglement = true;
  dto.attesteMajoriteResidence = true;
  return (await validate(dto)).filter(
    (erreur) => erreur.property === 'motDePasse',
  ).length;
}

describe('RegisterDto', () => {
  it('impose la même politique forte que le changement de mot de passe', async () => {
    expect(await erreursPour('court1A')).toBeGreaterThan(0);
    expect(await erreursPour('motdepasseassezlong')).toBeGreaterThan(0);
    expect(await erreursPour('MOTDEPASSEASSEZ1')).toBeGreaterThan(0);
    expect(await erreursPour('Motdepasseassez')).toBeGreaterThan(0);
    expect(await erreursPour('Motdepasseassez1!')).toBe(0);
  });

  it('accepte un code de parrainage optionnel de 12 caractères hexadécimaux', async () => {
    const dto = new RegisterDto();
    dto.email = 'test@example.com';
    dto.pseudo = 'testeur';
    dto.motDePasse = 'Motdepasseassez1!';
    dto.accepteCgu = true;
    dto.accepteReglement = true;
    dto.attesteMajoriteResidence = true;
    expect((await validate(dto)).length).toBe(0);
    dto.codeParrainage = 'invalid';
    expect(
      (await validate(dto)).some(
        (erreur) => erreur.property === 'codeParrainage',
      ),
    ).toBe(true);
    dto.codeParrainage = 'ABCDEF123456';
    expect(
      (await validate(dto)).some(
        (erreur) => erreur.property === 'codeParrainage',
      ),
    ).toBe(false);
  });

  it.each([
    ['accepteCgu', false],
    ['accepteReglement', false],
    ['attesteMajoriteResidence', false],
    ['accepteCgu', undefined],
    ['accepteReglement', undefined],
    ['attesteMajoriteResidence', undefined],
  ] as const)('exige %s égal à true', async (propriete, valeur) => {
    const dto = new RegisterDto();
    dto.email = 'test@example.com';
    dto.pseudo = 'testeur';
    dto.motDePasse = 'Motdepasseassez1!';
    dto.accepteCgu = true;
    dto.accepteReglement = true;
    dto.attesteMajoriteResidence = true;
    Object.assign(dto, { [propriete]: valeur });

    expect(
      (await validate(dto)).some((erreur) => erreur.property === propriete),
    ).toBe(true);
  });
});
