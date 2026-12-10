class MysqlRetailerRepository {
  constructor(uow) {
    this.uow = uow;
  }

  async listActive() {
    const [rows] = await this.uow.getRunner().query(
      `SELECT id, name, slug, website_url, adapter_key, is_active
       FROM retailers
       WHERE is_active = 1
       ORDER BY id ASC`,
    );

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      websiteUrl: row.website_url,
      adapterKey: row.adapter_key,
      isActive: row.is_active === 1,
    }));
  }
}

module.exports = {
  MysqlRetailerRepository,
};
