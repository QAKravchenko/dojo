import { type Page, type Locator, expect } from '@playwright/test';

/**
 * Page Object для редактора статей (/articles/editor) та сторінки перегляду статті (/articles/article/:slug)
 */
export class EditorPage {
  readonly page: Page;

  // Навігація
  readonly navNewArticle: Locator;

  // Форма редактора (/articles/editor)
  readonly editorForm: Locator;
  readonly titleInput: Locator;
  readonly descriptionInput: Locator;
  readonly bodyInput: Locator;
  readonly submitButton: Locator;

  // Сторінка створеної статті (/articles/article/:slug)
  readonly articleTitle: Locator;

  constructor(page: Page) {
    this.page = page;

    this.navNewArticle = page.getByTestId('nav-new-article');

    this.editorForm = page.getByTestId('editor-form');
    this.titleInput = page.getByTestId('editor-title');
    this.descriptionInput = page.getByTestId('editor-description');
    this.bodyInput = page.getByTestId('editor-body');
    this.submitButton = page.getByTestId('editor-submit');

    this.articleTitle = page.getByTestId('article-title');
  }

  /**
   * Відкриває редактор нової статті під авторизованим користувачем
   */
  async openEditor(): Promise<void> {
    await this.page.goto('/articles');
    await expect(this.navNewArticle).toBeVisible();
    await this.navNewArticle.click();
    await expect(this.page).toHaveURL(/\/articles\/editor$/);
    await expect(this.editorForm).toBeVisible();
  }

  /**
   * Заповнює заголовок, опис та текст статті
   */
  async fillArticle(title: string, description: string, body: string): Promise<void> {
    await this.titleInput.fill(title);
    await this.descriptionInput.fill(description);
    await this.bodyInput.fill(body);
  }

  /**
   * Натискає кнопку публікації статті
   */
  async publish(): Promise<void> {
    await this.submitButton.click();
  }
}
