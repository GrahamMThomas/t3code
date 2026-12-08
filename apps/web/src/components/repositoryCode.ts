const CODE_LENGTH = 3;

/** Short label for a repository path: initials of a multi-word name, else its first letters. */
export function repositoryCode(repository: string): string {
  const name = repository.split("/").at(-1) ?? repository;
  const words = name.split(/[-_.]+/).filter((word) => word.length > 0);
  if (words.length > 1) {
    return words
      .slice(0, CODE_LENGTH)
      .map((word) => word.charAt(0))
      .join("")
      .toUpperCase();
  }
  return name.slice(0, CODE_LENGTH).toUpperCase();
}
