/**
 * Guias del sitio, en el orden en que se leen. Una sola lista alimenta las
 * tarjetas de la portada, el menu "Guias" del navbar y los enlaces
 * anterior/siguiente al pie de cada guia: agregar una guia es agregar una
 * entrada aqui y su pagina .md en src/pages/.
 */
export interface Guide {
	/** Ruta de la pagina, sin base ni barras: src/pages/<slug>.md */
	slug: string;
	/** Nombre corto, para el navbar y las tarjetas. */
	label: string;
	/** Una linea sobre lo que cubre la guia. */
	blurb: string;
	/** Fragmento de codigo que identifica al lenguaje en la tarjeta. */
	snippet: string;
	/** Nombre de archivo para la barra de la tarjeta, al estilo de un editor. */
	file: string;
}

export const guides: Guide[] = [
	{
		slug: 'python',
		label: 'Python',
		blurb: 'Operadores, listas y sus métodos, slicing, control de flujo y funciones.',
		snippet: 'print("Hola")',
		file: 'hola.py',
	},
	{
		slug: 'cpp',
		label: 'C++',
		blurb: 'Tipos, arreglos, funciones, entrada y salida, punteros y compilación con g++.',
		snippet: 'std::cout << "Hola";',
		file: 'hola.cpp',
	},
	{
		slug: 'java',
		label: 'Java',
		blurb: 'Sintaxis, tipos de datos y programación orientada a objetos paso a paso.',
		snippet: 'System.out.println("Hola");',
		file: 'Hola.java',
	},
	{
		slug: 'git',
		label: 'Git',
		blurb: 'Control de versiones, ramas, commits y el flujo de trabajo con GitHub.',
		snippet: 'git commit -m "Hola"',
		file: 'terminal',
	},
];

/** Ruta absoluta de una guia, con la base del sitio. */
export const guideHref = (slug: string) => `${import.meta.env.BASE_URL}${slug}/`;
