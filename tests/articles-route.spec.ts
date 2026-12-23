import { test, expect } from '../fixtures/auth.fixture';

interface CreateArticleRequestBody {
  article: {
    title: string;
    description: string;
    body: string;
    tagList?: string[];
    category?: string;
    visibility?: string;
    allowComments?: boolean;
    cover?: string;
  };
}

interface ArticleResponseBody {
  article: {
    slug: string;
    title: string;
  };
}

test.describe('Dojo Articles: перехоплення запитів через page.route', () => {
  // ============================================================================
  // 1. Зміна даних статті перед відправленням на сервер (route.continue)
  // ============================================================================
  test('route.continue: підміна заголовка статті у запиті POST /api/articles', async ({
    page,
    baseURL,
    authToken,
    editorPage,
  }) => {
    const formTitle = 'Стаття з форми';
    const replacedTitle = 'Стаття після підміни';
    const description = 'Опис тестової статті для перевірки route.continue';
    const body = 'Основний текст статті, який залишається незмінним після підміни заголовка.';

    let createdSlug: string | undefined;

    // Реєструємо перехоплення POST /api/articles до дій, що запускають запит
    await page.route('**/api/articles', async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
        return;
      }

      const originalPayload = route.request().postDataJSON() as CreateArticleRequestBody;
      const modifiedPayload: CreateArticleRequestBody = {
        ...originalPayload,
        article: {
          ...originalPayload.article,
          title: replacedTitle,
        },
      };

      await route.continue({
        postData: JSON.stringify(modifiedPayload),
      });
    });

    try {
      // Відкриваємо редактор і заповнюємо форму вихідним заголовком
      await editorPage.openEditor();
      await editorPage.fillArticle(formTitle, description, body);

      // Реєструємо waitForResponse до кліку на кнопку публікації
      const createArticleResponsePromise = page.waitForResponse(
        (response) =>
          response.url().endsWith('/api/articles') &&
          response.request().method() === 'POST'
      );

      await editorPage.publish();

      const createResponse = await createArticleResponsePromise;
      expect(createResponse.ok()).toBeTruthy();

      const responseData = (await createResponse.json()) as ArticleResponseBody;
      createdSlug = responseData.article.slug;

      // Перевіряємо, що сторінка створеної статті показує підмінений заголовок, а не заголовок із форми
      await expect(page).toHaveURL(new RegExp(`/articles/article/${createdSlug}$`));
      await expect(editorPage.articleTitle).toBeVisible();
      await expect(editorPage.articleTitle).toHaveText(replacedTitle);
      await expect(editorPage.articleTitle).not.toHaveText(formTitle);
    } finally {
      // Прибираємо створену тестову статтю через API після завершення тесту
      if (createdSlug) {
        const origin = baseURL ? new URL(baseURL).origin : 'https://qadojo.fyi';
        await page.request.delete(`${origin}/api/articles/${createdSlug}`, {
          headers: { Authorization: `Token ${authToken}` },
        });
      }
    }
  });

  // ============================================================================
  // 2. Повернення підготовленого списку статей (route.fulfill)
  // ============================================================================
  test.describe('підміна відповіді списку статей без авторизації', () => {
    // Порожній storageState відкриває Global Feed (GET /api/articles?...) без зайвого створення юзера
    test.use({ storageState: { cookies: [], origins: [] } });

    test('route.fulfill: повернення мок-списку статей із GET /api/articles', async ({
      page,
      articlesPage,
    }) => {
      const mockArticle = {
        slug: 'moya-mok-stattya',
        title: 'Моя мок-стаття',
        description: 'Опис підготовленої статті, повернутої через route.fulfill.',
        body: 'Текст мок-статті для перевірки підміни відповіді.',
        tagList: ['playwright', 'mock'],
        category: 'automation',
        visibility: 'public',
        allowComments: true,
        cover: '',
        createdAt: '2026-12-23T12:00:00.000Z',
        updatedAt: '2026-12-23T12:00:00.000Z',
        favorited: false,
        favoritesCount: 7,
        author: {
          username: 'mock-author',
          bio: 'Автоматизатор тестування',
          image: '/avatar-placeholder.svg',
          following: false,
        },
      };

      // Реєструємо route.fulfill для GET /api/articles із query-параметрами до переходу на сторінку
      await page.route('**/api/articles?*', async (route) => {
        if (route.request().method() !== 'GET') {
          await route.continue();
          return;
        }

        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            articles: [mockArticle],
            articlesCount: 1,
          }),
        });
      });

      // Реєструємо очікування відповіді до відкриття сторінки списку статей
      const articlesResponsePromise = page.waitForResponse(
        (response) =>
          response.url().includes('/api/articles?') &&
          response.request().method() === 'GET'
      );

      await articlesPage.goto();

      const articlesResponse = await articlesResponsePromise;
      expect(articlesResponse.status()).toBe(200);

      // Перевіряємо, що у списку відображається рівно одна картка з підготовленим заголовком
      await expect(articlesPage.articleCards).toHaveCount(1);
      await expect(articlesPage.previewTitles).toHaveCount(1);
      await expect(articlesPage.previewTitles.first()).toHaveText(mockArticle.title);
      await expect(articlesPage.articleCards.first()).toContainText(mockArticle.description);
      await expect(articlesPage.articleCards.first()).toContainText(mockArticle.author.username);
    });
  });
});
