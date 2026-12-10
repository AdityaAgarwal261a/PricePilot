class MysqlCategoryRepository {
  constructor(uow) {
    this.uow = uow;
  }

  async listActive() {
    const [rows] = await this.uow.getRunner().query(
      `SELECT id, name, slug, icon_name, is_active
       FROM categories
       WHERE is_active = 1
       ORDER BY id ASC`,
    );

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      iconName: row.icon_name,
      isActive: row.is_active === 1,
    }));
  }
}

module.exports = {
  MysqlCategoryRepository,
};
