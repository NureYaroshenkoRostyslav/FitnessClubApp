# Фітнес-клуб

Веб-застосунок до лабораторної роботи №3 з дисципліни «Серверні рішення баз даних».
Back-end побудовано за підходом REST, front-end звертається до нього через `fetch`.

## Технології

- **База даних:** Microsoft SQL Server, T-SQL
- **Back-end:** C#, .NET 9, ASP.NET Core Web API, Dapper, Microsoft.Data.SqlClient, Swagger
- **Front-end:** HTML, CSS, JavaScript

## Запуск

Потрібні .NET 9 SDK і SQL Server.

1. Якщо бази `FitnessClubDB` ще немає, виконайте `sql/FitnessClubDB.sql`.
2. Виконайте `sql/usp_AddServiceSale.sql` та `sql/usp_UpdateServiceSale.sql`.
3. За потреби змініть назву сервера в `appsettings.json` (зараз `.\SQLEXPRESS`).
4. Запустіть `dotnet run` і відкрийте <http://localhost:5080>.

Swagger: <http://localhost:5080/swagger>

## API

| Метод | Адреса | Що робить |
|---|---|---|
| GET | `/api/services` | список послуг |
| GET | `/api/services/{id}` | послуга та всі її продажі |
| POST | `/api/services` | додає послугу |
| PUT | `/api/services/{id}` | змінює послугу |
| DELETE | `/api/services/{id}` | видаляє послугу, якщо за нею немає продажів |
| GET, POST | `/api/brands` | бренди обладнання, додавання бренду |
| PUT | `/api/brands/{id}` | змінює бренд |
| GET, POST | `/api/zones` | зони клубу, додавання зони |
| PUT | `/api/zones/{id}` | змінює зону |
| DELETE | `/api/zones/{id}` | видаляє зону, якщо її не використовують послуги чи тренери |
| POST | `/api/sales` | додає продаж, процедура `usp_AddServiceSale` |
| PUT | `/api/sales/{id}` | змінює продаж, процедура `usp_UpdateServiceSale` |
| DELETE | `/api/sales?brandName=` | видаляє продажі бренду, процедура `usp_DeleteSalesByBrand` |
| GET | `/api/statistics/cheapest-cost?date=` | скалярна функція `GetCheapestServiceCostByData1` |
| GET | `/api/statistics/cheapest-services?date=&zoneId=` | таблична функція `fn_GetCheapestServiceByDateAndZone` |

Процедури `usp_AddServiceSale` і `usp_UpdateServiceSale` перевіряють дані й генерують помилки через `THROW`.
Клас `SqlExceptionHandler` перетворює їх на відповідь 400, а сторінка показує текст користувачу.
