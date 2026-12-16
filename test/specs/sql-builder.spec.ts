import { SQLBuilder } from '@/sql-builder';

/**
 * フォーマッター
 *
 * @param {string} sql
 * @returns {string}
 */
const formatSQL = (sql: string): string => {
  let str = '';
  if (sql) {
    const lines = sql.split('\n');
    for (const line of lines) {
      if (!line.match(/^[\s]*\-\-.*$/)) {
        str += line;
        str += ' ';
      }
    }
  }
  return str.trim().replace(/\r\n|\r|\n/g, ' ').replace(/\t/g, ' ').replace(/[ ]{2,}/g, ' ');
}

describe('@/sql-builder.ts', () => {

  describe('generateSQL', () => {

    const builder = new SQLBuilder();

    describe('Typical Test Cases', () => {

      it('generateSQL.typical.if.001', () => {
        // すべてのIF条件が成立する(BEGINあり)
        const template = `
          SELECT COUNT(*) AS cnt FROM activity
          /*BEGIN*/WHERE
            1 = 1
            /*IF projectNames.length*/AND project_name IN (/*projectNames*/'project1')/*END*/
            /*IF nodeNames.length*/AND node_name IN (/*nodeNames*/'node1')/*END*/
            /*IF jobNames.length*/AND job_name IN (/*jobNames*/'job1')/*END*/
            /*IF statuses.length*/AND status IN (/*statuses*/1)/*END*/
          /*END*/
        `;
        const bindEntity = {
          projectNames: ['pj1', 'pj2'],
          nodeNames: ['node1', 'node2'],
          jobNames: ['job1', 'job2'],
          statuses: [1, 2]
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT COUNT(*) AS cnt FROM activity
          WHERE
            1 = 1
            AND project_name IN ('pj1','pj2')
            AND node_name IN ('node1','node2')
            AND job_name IN ('job1','job2')
            AND status IN (1,2)
        `));
      });
      it('generateSQL.typical.if.002', () => {
        // すべてのIF条件が成立する(BEGINなし)
        const template = `
          SELECT COUNT(*) AS cnt FROM activity
          WHERE
            1 = 1
            /*IF projectNames.length*/AND project_name IN (/*projectNames*/'project1')/*END*/
            /*IF nodeNames.length*/AND node_name IN (/*nodeNames*/'node1')/*END*/
            /*IF jobNames.length*/AND job_name IN (/*jobNames*/'job1')/*END*/
            /*IF statuses.length*/AND status IN (/*statuses*/1)/*END*/
        `;
        const bindEntity = {
          projectNames: ['pj1', 'pj2'],
          nodeNames: ['node1', 'node2'],
          jobNames: ['job1', 'job2'],
          statuses: [1, 2]
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT COUNT(*) AS cnt FROM activity
          WHERE
            1 = 1
            AND project_name IN ('pj1','pj2')
            AND node_name IN ('node1','node2')
            AND job_name IN ('job1','job2')
            AND status IN (1,2)
        `));
      });
      it('generateSQL.typical.if.003', () => {
        // IF条件の一部が成立しない
        const template = `
          SELECT COUNT(*) AS cnt FROM activity
          /*BEGIN*/WHERE
            1 = 1
            /*IF projectNames.length*/AND project_name IN (/*projectNames*/'project1')/*END*/
            /*IF nodeNames.length*/AND node_name IN (/*nodeNames*/'node1')/*END*/
            /*IF jobNames.length*/AND job_name IN (/*jobNames*/'job1')/*END*/
            /*IF statuses.length*/AND status IN (/*statuses*/1)/*END*/
          /*END*/
        `;
        const bindEntity = {
          projectNames: ['pj1', 'pj2'],
          statuses: [1, 2]
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT COUNT(*) AS cnt FROM activity
          WHERE
            1 = 1
            AND project_name IN ('pj1','pj2')
            AND status IN (1,2)
        `));
      });
      it('generateSQL.typical.if.004', () => {
        // IF条件のすべてが成立しない(BEGIN内が成立しない)
        const template = `
          SELECT COUNT(*) AS cnt FROM activity
          /*BEGIN*/WHERE
            1 = 1
            /*IF projectNames.length*/AND project_name IN (/*projectNames*/'project1')/*END*/
            /*IF nodeNames.length*/AND node_name IN (/*nodeNames*/'node1')/*END*/
            /*IF jobNames.length*/AND job_name IN (/*jobNames*/'job1')/*END*/
            /*IF statuses.length*/AND status IN (/*statuses*/1)/*END*/
          /*END*/
        `;
        const bindEntity = {
          projectNames: [] // 長さ0の配列
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT COUNT(*) AS cnt FROM activity
        `));
      });

      it('generateSQL.typical.if.005', () => {
        // 単純IF(ELSEIF/ELSE無し)が不成立で /*END*/ がテンプレート末尾にあってもタグが残らないこと
        const template = `SELECT * FROM users WHERE 1 = 1
            /*IF flag*/AND name = /*userName*/'AAA'/*END*/`;
        const bindEntity = {
          flag: false
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(sql).not.toContain('/*END*/');
        expect(formatSQL(sql)).toBe(formatSQL('SELECT * FROM users WHERE 1 = 1'));
      });

      it('generateSQL.typical.begin.001', () => {
        // BEGIN内のIFがすべて不成立で /*END*/ がテンプレート末尾にあっても、BEGINごと消えタグが残らないこと
        const template = `SELECT COUNT(*) AS cnt FROM activity
          /*BEGIN*/WHERE
            /*IF projectNames.length*/AND project_name IN (/*projectNames*/'project1')/*END*//*END*/`;
        const bindEntity = {
          projectNames: []
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(sql).not.toContain('/*END*/');
        expect(formatSQL(sql)).toBe(formatSQL('SELECT COUNT(*) AS cnt FROM activity'));
      });

      it ('generateSQL.typical.elseif.001', () => {
        // IF条件に合致(ELSEIF/ELSEがある)
        const template = `
          SELECT * FROM users
          WHERE
            1 = 1
            /*IF userName === 'a'*/AND userName = /*userName*/'AAA'
            /*ELSEIF userName === 'b'*/AND userName = /*userName*/'BBB'
            /*ELSE*/AND userName = /*default*/'CCC'
            /*END*/
        `;
        const bindEntity = {
          userName: 'a',
          default: 'XXX'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            1 = 1
            AND userName = 'a'
        `));
      });
      it ('generateSQL.typical.elseif.002', () => {
        // ELSEIF条件に合致
        const template = `
          SELECT * FROM users
          WHERE
            1 = 1
            /*IF userName === 'a'*/AND userName = /*userName*/'AAA'
            /*ELSEIF userName === 'b'*/AND userName = /*userName*/'BBB'
            /*ELSE*/AND userName = /*default*/'CCC'
            /*END*/
        `;
        const bindEntity = {
          userName: 'b',
          default: 'XXX'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            1 = 1
            AND userName = 'b'
        `));
      });

      it('generateSQL.typical.elseif.003', () => {
        // 2番目のELSEIF条件に合致
        const template = `
          SELECT * FROM users
          WHERE
            1 = 1
            /*IF userName === 'a'*/AND name = 'A'
            /*ELSEIF userName === 'b'*/AND name = 'B'
            /*ELSEIF userName === 'c'*/AND name = 'C'
            /*ELSE*/AND name = 'D'
            /*END*/
        `;
        const bindEntity = {
          userName: 'c'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            1 = 1
            AND name = 'C'
        `));
      });

      it('generateSQL.typical.elseif.004', () => {
        // ELSEがなく、どの条件にも合致しないケース
        const template = `
          SELECT * FROM users
          WHERE
            1 = 1
            /*IF userName === 'a'*/AND name = 'A'
            /*ELSEIF userName === 'b'*/AND name = 'B'
            /*END*/
        `;
        const bindEntity = {
          userName: 'z'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            1 = 1
        `));
      });

      it('generateSQL.typical.elseif.004b', () => {
        // elseif.004 と同じく ELSE無し・どの条件にも合致しないケースだが、
        // /*END*/ がテンプレート末尾(直後に文字・改行が無い)にある。
        // 以前は ELSEIF不成立時のEND探索誤りにより /*END*/ タグが出力に残るバグがあった。修正済みで、これはその回帰防止テスト。
        // NOTE: テンプレートが /*END*/ で終わること。末尾に改行を足すと当時のバグは再現しなかった。
        const template = `SELECT * FROM users WHERE 1 = 1
            /*IF userName === 'a'*/AND name = 'A'
            /*ELSEIF userName === 'b'*/AND name = 'B'
            /*END*/`;
        const bindEntity = {
          userName: 'z'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(sql).not.toContain('/*END*/');
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users WHERE 1 = 1
        `));
      });

      it('generateSQL.typical.elseif.005', () => {
        // ELSEIFの中にさらにIFがある入れ子構造
        const template = `
          SELECT * FROM baskets
          WHERE
            1 = 1
            /*IF category === 'fruit'*/
              AND category = 'fruit'
              /*IF name === 'apple'*/AND item = 'APPLE'/*END*/
            /*ELSEIF category === 'vegetable'*/
              AND category = 'vegetable'
              /*IF name === 'carrot'*/AND item = 'CARROT'/*ELSE*/AND item = 'OTHER_VEGE'/*END*/
            /*END*/
        `;
        const bindEntity = {
          category: 'vegetable',
          name: 'carrot'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM baskets
          WHERE
            1 = 1
            AND category = 'vegetable'
            AND item = 'CARROT'
        `));
      });

      it('generateSQL.typical.elseif.006', () => {
        // ELSEIFでマッチしたときにBEGINが反応することの確認
        const template = `
          SELECT * FROM baskets
          /*BEGIN*/
          WHERE
            1 = 1
            /*IF category === 'fruit'*/
              AND category = 'fruit'
              /*IF name === 'apple'*/AND item = 'APPLE'/*END*/
            /*ELSEIF category === 'vegetable'*/
              AND category = 'vegetable'
              /*IF name === 'carrot'*/AND item = 'CARROT'/*ELSE*/AND item = 'OTHER_VEGE'/*END*/
            /*END*/
          /*END*/
        `;
        const bindEntity = {
          category: 'vegetable',
          name: 'carrot'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM baskets
          WHERE
            1 = 1
            AND category = 'vegetable'
            AND item = 'CARROT'
        `));
      });

      it('generateSQL.typical.elseif.007', () => {
        // ELSEでマッチしたときにBEGINが反応することの確認
        const template = `
          SELECT * FROM baskets
          /*BEGIN*/
          WHERE
            1 = 1
            /*IF category === 'fruit'*/
              AND category = 'fruit'
              /*IF name === 'apple'*/AND item = 'APPLE'/*END*/
            /*ELSEIF category === 'vegetable'*/
              AND category = 'vegetable'
              /*IF name === 'carrot'*/AND item = 'CARROT'/*ELSE*/AND item = 'OTHER_VEGE'/*END*/
            /*ELSE*/
              AND category = 'ALL'
            /*END*/
          /*END*/
        `;
        const bindEntity = {
          category: 'all'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM baskets
          WHERE
            1 = 1
            AND category = 'ALL'
        `));
      });

      it('generateSQL.typical.else.001', () => {
        // ELSE条件に合致
        const template = `
          SELECT * FROM users
          WHERE
            1 = 1
            /*IF userName === 'a'*/AND name = 'A'
            /*ELSEIF userName === 'b'*/AND name = 'B'
            /*ELSE*/AND name = 'C'
            /*END*/
        `;
        const bindEntity = {
          userName: 'z'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            1 = 1
            AND name = 'C'
        `));
      });

      it('generateSQL.typical.else.002', () => {
        // IF/ELSE で /*END*/ がテンプレート末尾にあってもタグが残らないこと
        const template = `SELECT * FROM users WHERE 1 = 1
            /*IF flag*/AND name = 'A'/*ELSE*/AND name = 'DEFAULT'/*END*/`;
        const bindEntity = {
          flag: false
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(sql).not.toContain('/*END*/');
        expect(formatSQL(sql)).toBe(formatSQL(`SELECT * FROM users WHERE 1 = 1 AND name = 'DEFAULT'`));
      });

      it('generateSQL.typical.005', () => {
        // NULL値のバインド
        const template = `
          INSERT INTO users (
            user_id,
            user_name,
            email,
            age
          ) VALUES (
            /*userId*/0,
            /*userName*/'anonymous',
            /*email*/'dummy@example.com',
            /*age*/0
          )
        `;
        const bindEntity = {
          userId: 1001,
          userName: 'Alice',
          email: undefined,
          age: null
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          INSERT INTO users (
            user_id,
            user_name,
            email,
            age
          ) VALUES (
            1001,
            'Alice',
            NULL,
            NULL
          )
        `));
      });
    });

    describe('Syntax Test Cases', () => {
      it('generateSQL.syntax.for.001', () => {
        // FOR文の展開(BEGINあり)
        const template = `
          SELECT * FROM activity
          /*BEGIN*/WHERE
            1 = 1
            /*FOR name:projectNames*/AND project_name LIKE '%' || /*name*/'aaa' || '%'/*END*/
          /*END*/
        `;
        const bindEntity = {
          projectNames: ['aaa', 'bbb', 'ccc']
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM activity
          WHERE
            1 = 1
            AND project_name LIKE '%' || 'aaa' || '%'
            AND project_name LIKE '%' || 'bbb' || '%'
            AND project_name LIKE '%' || 'ccc' || '%'
        `));
      });
      it('generateSQL.syntax.for.002', () => {
        // FOR文の展開(BEGINなし)
        const template = `
          SELECT * FROM activity
          WHERE
            1 = 1
            /*FOR name:projectNames*/AND project_name LIKE '%' || /*name*/'aaa' || '%'/*END*/
        `;
        const bindEntity = {
          projectNames: ['aaa', 'bbb', 'ccc']
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM activity
          WHERE
            1 = 1
            AND project_name LIKE '%' || 'aaa' || '%'
            AND project_name LIKE '%' || 'bbb' || '%'
            AND project_name LIKE '%' || 'ccc' || '%'
        `));
      });
      it('generateSQL.syntax.for.003', () => {
        // FOR文の展開(要素間にカンマを付与)
        const template = `
          SELECT * FROM users
          WHERE
            (user_id, location) IN (
              /*FOR item:userMapping*/
                -- 最後の要素以外にカンマを付与
                (/*item.user_id*/123, /*item.location*/'Tokyo')/*IF _count < userMapping.length*/,/*END*/
              /*END*/
            )
        `;
        const sql = builder.generateSQL(template, {
          userMapping: [
            { user_id: 5, location: 'JP' },
            { user_id: 6, location: 'US' },
            { user_id: 7, location: 'SG' }
          ]
        });
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            (user_id, location) IN (
              (5, 'JP'),
              (6, 'US'),
              (7, 'SG')
            )
        `));
      });
      it('generateSQL.syntax.for.004', () => {
        // 特殊ケース: FOR文の中にFORと関連しないタグが存在する
        const template = `
          SELECT * FROM items
          /*BEGIN*/WHERE
            1 = 1
            /*FOR id:itemIds*/
              AND item_id = /*id*/0
              AND item_name LIKE '%' || /*name*/'default' || '%'
            /*END*/
          /*END*/
        `;
        const bindEntity = {
          itemIds: [1, 2],
          name: 'test' // FORと関連のない値
        };
        const sql = builder.generateSQL(template, bindEntity);
        // 以下のSQLは実際には結果を返さないクエリになるが、生成する分には正しく生成できる
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM items
          WHERE
            1 = 1
            AND item_id = 1
            AND item_name LIKE '%' || 'test' || '%'
            AND item_id = 2
            AND item_name LIKE '%' || 'test' || '%'
        `));
      });
      it('generateSQL.syntax.for.005', () => {
        // FORのコレクションが null の場合は何も展開されない
        const template = `
          SELECT * FROM activity
          /*BEGIN*/WHERE
            1 = 1
            /*FOR name:projectNames*/AND project_name LIKE '%' || /*name*/'aaa' || '%'/*END*/
          /*END*/
        `;
        const bindEntity = {
          projectNames: null
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM activity
        `));
      });
      it('generateSQL.syntax.for.006', () => {
        // FORのコレクションが undefined の場合は何も展開されない
        const template = `
          SELECT * FROM activity
          /*BEGIN*/WHERE
            1 = 1
            /*FOR name:projectNames*/AND project_name LIKE '%' || /*name*/'aaa' || '%'/*END*/
            /*IF status != null*/AND status = /*status*/1/*END*/
          /*END*/
        `;
        const bindEntity = {
          status: 10
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM activity
          WHERE
            1 = 1
            AND status = 10
        `));
      });

      it('generateSQL.syntax.for.007', () => {
        // FORの対象が空配列で /*END*/ がテンプレート末尾にあってもタグが残らないこと
        const template = `SELECT * FROM users WHERE 1 = 1
            /*FOR name:projectNames*/AND project_name LIKE '%' || /*name*/'aaa' || '%'/*END*/`;
        const bindEntity = {
          projectNames: []
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(sql).not.toContain('/*END*/');
        expect(formatSQL(sql)).toBe(formatSQL('SELECT * FROM users WHERE 1 = 1'));
      });

      it('generateSQL.syntax.dummy_params.001', () => {
        // ダミー値の文字列リテラルの中にエスケープされたシングルクォートがある
        const template = `
          SELECT
            *
          FROM users
          WHERE
            user_name = /*userName*/'John''Bob'
        `;
        const entity = { userName: 'Jamie' };

        const sql = builder.generateSQL(template, entity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            *
          FROM users
          WHERE
            user_name = 'Jamie'
        `));
      });
      it('generateSQL.syntax.dummy_params.002', () => {
        // ダミー値が符号付き数値
        const template = `
          SELECT
            *
          FROM users
          WHERE
            score = /*score*/-100
        `;
        const entity = { score: 87 };

        const sql = builder.generateSQL(template, entity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            *
          FROM users
          WHERE
            score = 87
        `));
      });
      it('generateSQL.syntax.dummy_params.003', () => {
        // ダミー値が真偽値
        const template = `
          SELECT
            *
          FROM users
          WHERE
            active IS /*isActive*/FALSE
        `;
        const entity = { isActive: true };

        const sql = builder.generateSQL(template, entity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            *
          FROM users
          WHERE
            active IS TRUE
        `));
      });
      it('generateSQL.syntax.dummy_params.004', () => {
        // ダミー値の文字列リテラルないにセミコロンがあり、外側にもセミコロンがある
        const template = `
          DECLARE region_name STRING DEFAULT /*region*/'JP;Tokyo';
        `;
        const entity = { region: 'US;NewYork' };

        const sql = builder.generateSQL(template, entity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          DECLARE region_name STRING DEFAULT 'US;NewYork';
        `));
      });
      it('generateSQL.syntax.dummy_params.005', () => {
        // 数値のダミー値の後にセミコロンがある
        const template = `
          DECLARE user_id INT64 DEFAULT /*userId*/3;
        `;
        const entity = { userId: 999 };

        const sql = builder.generateSQL(template, entity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          DECLARE user_id INT64 DEFAULT 999;
        `));
      });
      it('generateSQL.syntax.dummy_params.006', () => {
        // ダミーパラメータの後にカンマがある
        const template = `
          UPDATE users SET
            /*IF !!Nationality*/nationality = /*Nationality*/'PHL',/*END*/
            status = /*Status*/1,
            modified_at = CURRENT_TIMESTAMP
          RETURNING
            *
        `;

        const bindEntity = {
          Nationality: 'PHL',
          Status: 10
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          UPDATE users SET
            nationality = 'PHL',
            status = 10,
            modified_at = CURRENT_TIMESTAMP
          RETURNING
            *
        `));
      });

      it('generateSQL.syntax.dummy_params.007', () => {
        // 先頭に固定値があり、単一値をバインドする
        const template = `
          SELECT * FROM users
          WHERE
            region_code IN ('', /*regionCode*/'JP')
            AND status IN (0, /*status*/1)
        `;
        const entity = {
          regionCode: 'CA',
          status: 5
        };

        const sql = builder.generateSQL(template, entity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            region_code IN ('', 'CA')
            AND status IN (0, 5)
        `));
      });
      it('generateSQL.syntax.dummy_params.008', () => {
        // 末尾に固定値があり、単一値をバインドする
        const template = `
          SELECT * FROM users
          WHERE
            region_code IN (/*regionCode*/'JP', '')
            AND status IN (/*status*/1, 9)
        `;
        const entity = {
          regionCode: 'CA',
          status: 5
        };

        const sql = builder.generateSQL(template, entity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            region_code IN ('CA', '')
            AND status IN (5, 9)
        `));
      });
      it('generateSQL.syntax.dummy_params.009', () => {
        // 先頭と末尾に固定値があり、単一値をバインドする
        const template = `
          SELECT * FROM users
          WHERE
            region_code IN ('', /*regionCode*/'JP', 'US')
            AND status IN (0, /*status*/1, 9)
        `;
        const entity = {
          regionCode: 'CA',
          status: 5
        };

        const sql = builder.generateSQL(template, entity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            region_code IN ('', 'CA', 'US')
            AND status IN (0, 5, 9)
        `));
      });
      it('generateSQL.syntax.dummy_params.010', () => {
        // 先頭に固定値があり、配列をバインドする
        const template = `
          SELECT * FROM users
          WHERE
            region_code IN ('', /*regionCodes*/'JP')
            AND status IN (0, /*statuses*/1)
        `;
        const entity = {
          regionCodes: ['CA', 'SG'],
          statuses: [5, 6]
        };

        const sql = builder.generateSQL(template, entity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            region_code IN ('', 'CA','SG')
            AND status IN (0, 5,6)
        `));
      });
      it('generateSQL.syntax.dummy_params.011', () => {
        // 末尾に固定値があり、配列をバインドする
        const template = `
          SELECT * FROM users
          WHERE
            region_code IN (/*regionCodes*/'JP', '')
            AND status IN (/*statuses*/1, 9)
        `;
        const entity = {
          regionCodes: ['CA', 'SG'],
          statuses: [5, 6]
        };

        const sql = builder.generateSQL(template, entity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            region_code IN ('CA','SG', '')
            AND status IN (5,6, 9)
        `));
      });
      it('generateSQL.syntax.dummy_params.012', () => {
        // 先頭と末尾に固定値があり、配列をバインドする
        const template = `
          SELECT * FROM users
          WHERE
            region_code IN ('', /*regionCodes*/'JP', 'US')
            AND status IN (0, /*statuses*/1, 9)
        `;
        const entity = {
          regionCodes: ['CA', 'SG'],
          statuses: [5, 6]
        };

        const sql = builder.generateSQL(template, entity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            region_code IN ('', 'CA','SG', 'US')
            AND status IN (0, 5,6, 9)
        `));
      });
      it('generateSQL.syntax.dummy_params.013', () => {
        // 固定値の間に、単一値と配列のバインドが並ぶ
        const template = `
          SELECT * FROM users
          WHERE
            region_code IN ('', /*regionCode*/'JP', /*regionCodes*/'CA', 'US')
        `;
        const entity = {
          regionCode: 'JP',
          regionCodes: ['CA', 'SG']
        };

        const sql = builder.generateSQL(template, entity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            region_code IN ('', 'JP', 'CA','SG', 'US')
        `));
      });
      it('generateSQL.syntax.dummy_params.014', () => {
        // カンマの前後に空白がなくても、ダミー値は直後のリテラル1つだけになる
        const template = `
          SELECT * FROM users
          WHERE
            region_code IN (/*regionCode*/'JP','')
            AND status IN (/*status*/1,9)
            AND verified IN (/*verified*/true,false)
        `;
        const entity = {
          regionCode: 'CA',
          status: 5,
          verified: false
        };

        const sql = builder.generateSQL(template, entity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            region_code IN ('CA','')
            AND status IN (5,9)
            AND verified IN (FALSE,false)
        `));
      });
      it('generateSQL.syntax.dummy_params.015', () => {
        // ダミー値の文字列リテラルの中にカンマやエスケープしたクォートがある
        const template = `
          SELECT * FROM users
          WHERE
            name IN (/*name1*/'a,b', 'c')
            AND name IN (/*name2*/'it''s', 'd')
        `;
        const entity = {
          name1: 'x',
          name2: 'y'
        };

        const sql = builder.generateSQL(template, entity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            name IN ('x', 'c')
            AND name IN ('y', 'd')
        `));
      });
      it('generateSQL.syntax.dummy_params.016', () => {
        // IN句以外でも、バインドタグの後ろに書いた固定値は残る
        const template = `
          INSERT INTO users (id, status, name, memo) VALUES (/*id*/1, 0, /*name*/'a', 'fixed');
          SELECT COALESCE(/*value*/'a', 'default') AS value;
        `;
        const entity = {
          id: 10,
          name: 'x',
          value: null
        };

        const sql = builder.generateSQL(template, entity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          INSERT INTO users (id, status, name, memo) VALUES (10, 0, 'x', 'fixed');
          SELECT COALESCE(NULL, 'default') AS value;
        `));
      });
      it('generateSQL.syntax.101', () => {
        // 条件の後にバインドパラメータなし
        const template = `
          SELECT * FROM activity
          WHERE
            1 = 1
            /*IF status === 1*/AND NOW() - INTERVAL 1 days <= modified_at/*END*/
        `;
        const bindEntity = {
          status: 1
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM activity
          WHERE
            1 = 1
            AND NOW() - INTERVAL 1 days <= modified_at
        `));
      });
      it('generateSQL.syntax.102', () => {
        // 未定義のタグ記載時 => 構文不正とみなしてエラーを返す
        const template = `
          SELECT * FROM activity
          WHERE
            1 = 1
            AND name = /*UNKNOWN_TAG*/'dummy'
        `;
        const bindEntity = {};
        expect(() => {
          builder.generateSQL(template, bindEntity);
        }).toThrow(`[SQLBuilder] The property 'UNKNOWN_TAG' is not found in the bind entity. (Template index: 91)`);
      });
      it('generateSQL.syntax.103', () => {
        // バインドパラメータがSQL関数内に存在するケース
        const template = `
          SELECT * FROM activity
          WHERE
            1 = 1
            AND status = 1
            AND data_key = 'Name'
            AND CAST(/*since*/'2025-06-17T15:00:00.000+00:00' AS timestamp with time zone) <= modified_at
            AND modified_at < CAST(/*until*/'2025-06-18T15:00:00.000+00:00' AS timestamp with time zone)
        `;
        const bindEntity = {
          since: '2024-12-31T15:00:00.000+00:00',
          until: '2025-01-01T15:00:00.000+00:00'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM activity
          WHERE
            1 = 1
            AND status = 1
            AND data_key = 'Name'
            AND CAST('2024-12-31T15:00:00.000+00:00' AS timestamp with time zone) <= modified_at
            AND modified_at < CAST('2025-01-01T15:00:00.000+00:00' AS timestamp with time zone)
        `));
      });
      it('generateSQL.syntax.104', () => {
        // バインド変数の前後にスペースを含む書き方の場合(問題なくサポートできる)
        // /*IF projectNames.length */
        // /* projectNames */
        const template = `
          SELECT COUNT(*) AS cnt FROM activity
          WHERE
            1 = 1
            /*IF projectNames.length */ AND project_name IN (/* projectNames */'project1') /*END*/
            /*IF nodeNames.length */ AND node_name IN (/* nodeNames */'node1') /*END*/
            /*IF jobNames.length */ AND job_name IN (/* jobNames */'job1') /*END*/
            /*IF statuses.length */ AND status IN (/* statuses */1) /*END*/
        `;
        const bindEntity = {
          projectNames: ['pj1', 'pj2'],
          nodeNames: ['node1', 'node2'],
          jobNames: ['job1', 'job2'],
          statuses: [1, 2]
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT COUNT(*) AS cnt FROM activity
          WHERE
            1 = 1
            AND project_name IN ('pj1','pj2')
            AND node_name IN ('node1','node2')
            AND job_name IN ('job1','job2')
            AND status IN (1,2)
        `));
      });
      it('generateSQL.syntax.105', () => {
        // IFの単純なネストを含む構文
        const countSqlTemplate = `
          SELECT
            COUNT(*) AS "cnt"
          FROM activity
          WHERE
            1 = 1
            /*IF status == 10*/
              /*IF jobNames != null && jobNames.length*/AND job_names IN (/*jobNames*/'jobname')/*END*/
            /*END*/
        `;
        const bindEntity = {
          status: 10,
          jobNames: ['job1', 'job2']
        };
        const sql = builder.generateSQL(countSqlTemplate, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            COUNT(*) AS "cnt"
          FROM activity
          WHERE
            1 = 1
            AND job_names IN ('job1','job2')
        `));
      });
      it('generateSQL.syntax.106', () => {
        // IFの単純なネストを含む構文(上位のIFでfalse判定)
        const countSqlTemplate = `
          SELECT
            COUNT(*) AS "cnt"
          FROM activity
          WHERE
            1 = 1
            /*IF status == 10*/
              /*IF jobNames != null && jobNames.length*/AND job_names IN (/*jobNames*/'jobname')/*END*/
            /*END*/
        `;
        const bindEntity = {
          status: 9,
          jobNames: ['job1', 'job2']
        };
        const sql = builder.generateSQL(countSqlTemplate, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            COUNT(*) AS "cnt"
          FROM activity
          WHERE
            1 = 1
        `));
      });
      it('generateSQL.syntax.107', () => {
        // IFの単純なネストを含む構文(下位のIFでfalse判定)
        const countSqlTemplate = `
          SELECT
            COUNT(*) AS "cnt"
          FROM activity
          WHERE
            1 = 1
            /*IF status == 10*/
              /*IF jobNames != null && jobNames.length*/AND job_names IN (/*jobNames*/'jobname')/*END*/
            /*END*/
        `;
        const bindEntity = {
          status: 10,
          jobNames: []
        };
        const sql = builder.generateSQL(countSqlTemplate, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            COUNT(*) AS "cnt"
          FROM activity
          WHERE
            1 = 1
        `));
      });
      it('generateSQL.syntax.108', () => {
        // BEGEIN・IFのネストを含む構文
        const countSqlTemplate = `
          SELECT
            COUNT(*) AS "cnt"
          FROM judgement
          /*BEGIN*/WHERE
            1 = 1
            /*IF userIds?.length*/AND user_id IN (/*userIds*/123)/*END*/
            /*IF targetDate*/AND target_date = /*targetDate*/'2025-07-05'/*END*/
            /*IF notProcessed != null && modified != null && misjudged != null*/AND (
              /*BEGIN*/
                /*IF notProcessed*/misjudge IS NULL/*END*/
                /*IF notProcessed && (modified || misjudged)*/OR/*END*/
                /*IF modified*/misjudge = false/*END*/
                /*IF modified && misjudged*/OR/*END*/
                /*IF misjudged*/misjudge = true/*END*/
              /*END*/
            )/*END*/
          /*END*/
        `;
        const bindEntity = {
          userIds: [12345],
          targetDate: '2025-08-01',
          notProcessed: true,
          modified: true,
          misjudged: true,
          limit: 0,
          offset: 100
        };
        const sql = builder.generateSQL(countSqlTemplate, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            COUNT(*) AS "cnt"
          FROM judgement
          WHERE
            1 = 1
            AND user_id IN (12345)
            AND target_date = '2025-08-01'
            AND (
              misjudge IS NULL
              OR
              misjudge = false
              OR
              misjudge = true
            )
        `));
      });
      it('generateSQL.syntax.109', () => {
        // ダミーパラメータを含まない場合、バインド変数ではなくSQLのコメントとして扱う。
        const template = `
          SELECT * FROM table
          WHERE
            user_id = /*userId*/
            AND remarks = /*remarks*/
            AND verified IS TRUE
            AND status IN (/*statuses*/)
            AND /*verifiedAt*/ < verified_at
        `;
        const bindEntity = {
          userId: 12345,
          remarks: 'aaa,bbb,ccc',
          statuses: [1, 2, 3],
          verifiedAt: '2025-07-05'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM table
          WHERE
            user_id = /*userId*/
            AND remarks = /*remarks*/
            AND verified IS TRUE
            AND status IN (/*statuses*/)
            AND /*verifiedAt*/ < verified_at
        `));
      });
      it('generateSQL.syntax.110', () => {
        // ANY/CAST構文 => generateSQLでは未サポート
        const template = `
          SELECT
            id
          FROM users
          WHERE
            status = /*status*/1
            AND name = ANY (/*names*/ARRAY['John']::text[])
        `;
        const bindEntity = {
          status: 10,
          names: ['Bob', 'Alice']
        };
        expect(() => builder.generateSQL(template, bindEntity)).toThrow('PostgreSQL array bind (::type[]) is not supported in generateSQL.');
      });
      it('generateSQL.syntax.201', () => {
        // INSERT文で設定するカラムが動的(設定しない行が出力されないこと、行末尾のカンマが出力されること)
        const template = `
          INSERT INTO users (
            /*IF name !== undefined*/name,/*END*/
            /*IF !!gendar*/gendar,/*END*/
            /*IF status != null*/status,/*END*/
            user_id
          ) VALUES (
            /*IF name !== undefined*//*name*/'John',/*END*/
            /*IF !!gendar*//*gendar*/'M',/*END*/
            /*IF status != null*//*status*/1,/*END*/
            /*userId*/1
          )
        `;
        const bindEntity = {
          name: undefined,
          gendar: 'F',
          status: 10,
          userId: 12345
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          INSERT INTO users (
            gendar,
            status,
            user_id
          ) VALUES (
            'F',
            10,
            12345
          )
        `));
      });
      it('generateSQL.syntax.202', () => {
        // UPDATE文で設定するカラムが動的(行末尾のカンマが出力されること)
        const template = `
          UPDATE users SET
            /*IF name !== undefined*/name = /*name*/'John',/*END*/
            /*IF !!gendar*/gendar = /*gendar*/'M',/*END*/
            status = 10
          WHERE
            user_id = /*userId*/0
        `;
        const bindEntity = {
          name: null,
          gendar: 'F',
          userId: 1
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          UPDATE users SET
            name = NULL,
            gendar = 'F',
            status = 10
          WHERE
            user_id = 1
        `));
      });
      it('generateSQL.syntax.embed.001', () => {
        // テーブル名のリテラル置換
        const template = `
          SELECT
            *
          FROM /*EMBED table*/schema.dummy_table
          WHERE
            user_id = /*userId*/0
        `;
        const bindEntity = {
          table: 'users',
          userId: 12345
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            *
          FROM users
          WHERE
            user_id = 12345
        `));
      });
      it('generateSQL.syntax.embed.002', () => {
        // 複数カラム名、ORDER BYのリテラル置換
        const template = `
          SELECT
            /*EMBED columns*/*
          FROM users
          ORDER BY
            /*EMBED orderBy*/id
        `;
        const bindEntity = {
          columns: ['name', 'nationality'],
          orderBy: ['nationality ASC', 'user_id DESC']
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            name,nationality
          FROM users
          ORDER BY
            nationality ASC,user_id DESC
        `));
      });
      it('generateSQL.syntax.embed.003', () => {
        // 数値・真偽値はそのままリテラル置換
        const template = `
          SELECT
            *
          FROM users
          WHERE
            verified = /*EMBED verified*/false
          LIMIT /*EMBED limit*/10
        `;
        const bindEntity = {
          verified: true,
          limit: 100
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            *
          FROM users
          WHERE
            verified = true LIMIT 100
        `));
      });
      it('generateSQL.syntax.embed.004', () => {
        // 日付関数の粒度キーワードのリテラル置換
        const template = `
          SELECT
            DATE_TRUNC(created_at, /*EMBED granularity*/DAY) AS period
          FROM users
        `;
        const bindEntity = {
          granularity: 'MONTH'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            DATE_TRUNC(created_at, MONTH) AS period
          FROM users
        `));
      });
      it('generateSQL.syntax.embed.005', () => {
        // IF条件が成立しない場合は埋め込み変数も展開されない
        const template = `
          SELECT
            *
          FROM users
          WHERE
            1 = 1
            /*IF sortable*/ORDER BY /*EMBED orderBy*/id/*END*/
        `;
        const bindEntity = {
          sortable: false,
          orderBy: 'nationality'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            *
          FROM users
          WHERE
            1 = 1
        `));
      });
      it('generateSQL.syntax.embed.006', () => {
        // ドットで繋いだプロパティを指定できる
        const template = `
          SELECT
            *
          FROM /*EMBED source.table*/schema.dummy_table
        `;
        const bindEntity = {
          source: {
            table: 'ds.user_activity'
          }
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            *
          FROM ds.user_activity
        `));
      });
      it('generateSQL.syntax.embed.007', () => {
        // ブラケットで繋いだプロパティを指定できる
        const template = `
          SELECT
            *
          FROM /*EMBED source.table*/[schema].dummy_table
        `;
        const bindEntity = {
          source: {
            table: '[ds].user_activity'
          }
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            *
          FROM [ds].user_activity
        `));
      });
      it('generateSQL.syntax.embed.008', () => {
        // ダミー値の直後にカンマがある(カンマは次の項目との区切りなのでダミー値に含めない)
        const template = `
          SELECT
            /*EMBED columns*/id,
            name
          FROM users
        `;
        const bindEntity = {
          columns: ['user_id', 'age']
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            user_id,age,
            name
          FROM users
        `));
      });
      it('generateSQL.syntax.embed.009', () => {
        // カンマはダミー値に含めないため、後続のカラムは固定カラムとして残る
        const template = `
          SELECT
            /*EMBED columns*/id,name
          FROM users
        `;
        const bindEntity = {
          columns: ['user_id', 'age']
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            user_id,age,name
          FROM users
        `));
      });
    });

    describe('Operator Test Cases', () => {
      it('generateSQL.operator.001', () => {
        // IFに'!= null'を含む(全不一致)
        const template = `
          SELECT * FROM activity
          /*BEGIN*/WHERE
            1 = 1
            /*IF projectNames != null && projectNames.length*/AND project_name IN (/*projectNames*/'project1')/*END*/
            /*IF nodeNames != null && nodeNames.length*/AND node_name IN (/*nodeNames*/'node1')/*END*/
            /*IF jobNames != null && jobNames.length*/AND job_name IN (/*jobNames*/'job1')/*END*/
            /*IF statuses != null && statuses.length*/AND status IN (/*statuses*/1)/*END*/
            /*END*/
          ORDER BY started_at DESC NULLS LAST
          /*IF limit != null*/LIMIT /*limit*/100/*END*/
          /*IF offset != null*/OFFSET /*offset*/0/*END*/
        `;
        const bindEntity = {};
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM activity
          ORDER BY started_at DESC NULLS LAST
        `));
      });
      it('generateSQL.operator.002', () => {
        // IFに'!= null'を含む(一部一致)
        const template = `
          SELECT * FROM activity
          /*BEGIN*/WHERE
            1 = 1
            /*IF projectNames != null && projectNames.length*/AND project_name IN (/*projectNames*/'project1')/*END*/
            /*IF nodeNames != null && nodeNames.length*/AND node_name IN (/*nodeNames*/'node1')/*END*/
            /*IF jobNames != null && jobNames.length*/AND job_name IN (/*jobNames*/'job1')/*END*/
            /*IF statuses != null && statuses.length*/AND status IN (/*statuses*/1)/*END*/
          /*END*/
          ORDER BY started_at DESC NULLS LAST
          /*IF limit != null*/LIMIT /*limit*/100/*END*/
          /*IF offset != null*/OFFSET /*offset*/0/*END*/
        `;
        const bindEntity = {
          jobNames: ['job1', 'job2'],
          limit: 50
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM activity
          WHERE
            1 = 1
            AND job_name IN ('job1','job2')
          ORDER BY started_at DESC NULLS LAST
          LIMIT 50
        `));
      });
      it('generateSQL.operator.003', () => {
        // 数値の大小比較
        const template = `
          SELECT * FROM activity
          WHERE
            1 = 1
            /*IF 100 <= timeout && timeout <= 200*/AND timeout <= /*timeout*/100 /*END*/
        `;
        const bindEntity = {
          timeout: 150
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM activity
          WHERE
            1 = 1
            AND timeout <= 150
        `));
      });
      it('generateSQL.operator.004', () => {
        // 数値の大小比較
        const template = `
          SELECT * FROM activity
          WHERE
            1 = 1
            /*IF 100 <= timeout && timeout <= 200*/AND timeout <= /*timeout*/100 /*END*/
        `;
        const bindEntity = {
          timeout: 250
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM activity
          WHERE
            1 = 1
        `));
      });
      it('generateSQL.operator.005', () => {
        // !!演算子(合致)
        const template = `
          SELECT * FROM items
          WHERE
            1 = 1
            /*IF !!itemName*/AND name = /*itemName*/'name'/*END*/
        `;
        const bindEntity = {
          itemName: 'itemname'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM items
          WHERE
            1 = 1
            AND name = 'itemname'
        `));
      });
      it('generateSQL.operator.006', () => {
        // !!演算子(非合致)
        const template = `
          SELECT * FROM items
          WHERE
            1 = 1
            /*IF !!itemName*/AND name = /*itemName*/'name'/*END*/
        `;
        const bindEntity = {
          itemName: ''
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM items
          WHERE
            1 = 1
        `));
      });
      it('generateSQL.operator.007', () => {
        // !演算子(合致:空文字)
        const template = `
          SELECT * FROM items
          WHERE
            1 = 1
            /*IF !itemName*/AND name = /*itemName*/'name'/*END*/
        `;
        const bindEntity = {
          itemName: ''
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM items
          WHERE
            1 = 1
            AND name = ''
        `));
      });
      it('generateSQL.operator.008', () => {
        // !演算子(合致:null) => NULLが設定されるが、本来IS NULLになるようにテンプレートを作成すべきもの
        const template = `
          SELECT * FROM items
          WHERE
            1 = 1
            /*IF !itemName*/AND name = /*itemName*/'name'/*END*/
        `;
        const bindEntity = {
          itemName: null
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM items
          WHERE
            1 = 1
            AND name = NULL
        `));
      });
      it('generateSQL.operator.009', () => {
        // !演算子(非合致)
        const template = `
          SELECT * FROM items
          WHERE
            1 = 1
            /*IF !itemName*/AND name = /*itemName*/'name'/*END*/
        `;
        const bindEntity = {
          itemName: 'itemname'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM items
          WHERE
            1 = 1
        `));
      });
      it('generateSQL.operator.010', () => {
        // ?演算子(optional chaining)(合致)
        const template = `
          SELECT * FROM items
          WHERE
            1 = 1
            /*IF itemName?.length*/AND name = /*itemName*/'name'/*END*/
        `;
        const bindEntity = {
          itemName: 'itemname'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM items
          WHERE
            1 = 1
            AND name = 'itemname'
        `));
      });
      it('generateSQL.operator.011', () => {
        // ?演算子(optional chaining)(非合致)
        const template = `
          SELECT * FROM items
          WHERE
            1 = 1
            /*IF itemName?.length*/AND name = /*itemName*/'name'/*END*/
        `;
        const bindEntity = {
          itemName: null
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM items
          WHERE
            1 = 1
        `));
      });
      it('generateSQL.operator.012', () => {
        // || (OR条件 - 成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF id === 'a' || id === 'b'*/id = /*id*/'a'/*END*/
          /*END*/
        `;
        const bindEntity = {
          id: 'b'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            id = 'b'
        `));
      });
      it('generateSQL.operator.013', () => {
        // || (OR条件 - 不成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF id === 'a' || id === 'b'*/id = /*id*/'a'/*END*/
          /*END*/
        `;
        const bindEntity = {
          id: 'c'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.operator.014', () => {
        // && (AND条件 -- 成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF 1 <= id.length && id.length <= 3*/id = /*id*/'a'/*END*/
          /*END*/
        `;
        const bindEntity = {
          id: 'ab'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            id = 'ab'
        `));
      });
      it('generateSQL.operator.015', () => {
        // && (AND条件 -- 不成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF 1 <= id.length && id.length <= 3*/id = /*id*/'a'/*END*/
          /*END*/
        `;
        const bindEntity = {
          id: 'abcd'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.operator.016', () => {
        // == (等価条件 - 成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF id == 'x'*/id = /*id*/'a'/*END*/
          /*END*/
        `;
        const bindEntity = {
          id: 'x'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            id = 'x'
        `));
      });
      it('generateSQL.operator.017', () => {
        // == (等価条件 - 不成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF id == 'x'*/id = /*id*/'a'/*END*/
          /*END*/
        `;
        const bindEntity = {
          id: 'y'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.operator.018', () => {
        // != (不等価条件 - 成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF id != 'x'*/id = /*id*/'a'/*END*/
          /*END*/
        `;
        const bindEntity = {
          id: 'y'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            id = 'y'
        `));
      });
      it('generateSQL.operator.019', () => {
        // != (不等価条件 - 不成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF id != 'x'*/id = /*id*/'a'/*END*/
          /*END*/
        `;
        const bindEntity = {
          id: 'x'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.operator.020', () => {
        // === (厳密等価条件 - 成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF id === 'x'*/id = /*id*/'a'/*END*/
          /*END*/
        `;
        const bindEntity = {
          id: 'x'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            id = 'x'
        `));
      });
      it('generateSQL.operator.021', () => {
        // === (厳密等価条件 - 不成立, 型違い)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF id === 1*/id = /*id*/'a'/*END*/
          /*END*/
        `;
        const bindEntity = {
          id: '1' // 文字列の'1'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.operator.022', () => {
        // !== (厳密不等価条件 - 成立, 型違い)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF id !== 1*/id = /*id*/'a'/*END*/
          /*END*/
        `;
        const bindEntity = {
          id: '1' // 文字列の'1'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            id = '1'
        `));
      });
      it('generateSQL.operator.023', () => {
        // !== (厳密不等価条件 - 不成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF id !== 'x'*/id = /*id*/'a'/*END*/
          /*END*/
        `;
        const bindEntity = {
          id: 'x'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.operator.024', () => {
        // === (厳密等価条件:nullに対する判定 - 成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            1 = 1
            /*IF id === null*/AND id = 'x'/*END*/
          /*END*/
        `;
        const bindEntity = {
          id: null
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            1 = 1
            AND id = 'x'
        `));
      });
      it('generateSQL.operator.025', () => {
        // === (厳密等価条件:nullに対する判定 - 不成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            1 = 1
            /*IF id === null*/AND id = 'x'/*END*/
          /*END*/
        `;
        const bindEntity = {
          id: undefined
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.operator.026', () => {
        // === (厳密等価条件:undefinedに対する判定 - 成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            1 = 1
            /*IF id === undefined*/AND id = 'x'/*END*/
          /*END*/
        `;
        const bindEntity = {
          id: undefined
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            1 = 1
            AND id = 'x'
        `));
      });
      it('generateSQL.operator.027', () => {
        // === (厳密等価条件:undefinedに対する判定 - 不成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            1 = 1
            /*IF id === undefined*/AND id = 'x'/*END*/
          /*END*/
        `;
        const bindEntity = {
          id: 'a'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.operator.028', () => {
        // < (未満条件 - 成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF age < 30*/age = /*age*/0/*END*/
          /*END*/
        `;
        const bindEntity = {
          age: 25
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            age = 25
        `));
      });
      it('generateSQL.operator.029', () => {
        // < (未満条件 - 不成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF age < 30*/age = /*age*/0/*END*/
          /*END*/
        `;
        const bindEntity = {
          age: 30
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.operator.030', () => {
        // <= (以下条件 - 成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF age <= 30*/age = /*age*/0/*END*/
          /*END*/
        `;
        const bindEntity = {
          age: 30
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            age = 30
        `));
      });
      it('generateSQL.operator.031', () => {
        // <= (以下条件 - 不成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF age <= 30*/age = /*age*/0/*END*/
          /*END*/
        `;
        const bindEntity = {
          age: 31
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.operator.032', () => {
        // > (より大条件 - 成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF age > 30*/age = /*age*/0/*END*/
          /*END*/
        `;
        const bindEntity = {
          age: 31
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            age = 31
        `));
      });
      it('generateSQL.operator.033', () => {
        // > (より大条件 - 不成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF age > 30*/age = /*age*/0/*END*/
          /*END*/
        `;
        const bindEntity = {
          age: 30
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.operator.034', () => {
        // >= (以上条件 - 成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF age >= 30*/age = /*age*/0/*END*/
          /*END*/
        `;
        const bindEntity = {
          age: 30
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            age = 30
        `));
      });
      it('generateSQL.operator.035', () => {
        // >= (以上条件 - 不成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF age >= 30*/age = /*age*/0/*END*/
          /*END*/
        `;
        const bindEntity = {
          age: 29
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.operator.036', () => {
        // ! (NOT演算子 - 成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF !isAdmin*/status = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          isAdmin: false
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            status = 0
        `));
      });
      it('generateSQL.operator.037', () => {
        // ! (NOT演算子 - 不成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF !isAdmin*/status = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          isAdmin: true
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
    });

    describe('Multiple Operator Test Cases', () => {
      it('generateSQL.multiple-operator.001', () => {
        // 複合条件: ORとANDの組み合わせと括弧
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF (role === 'admin' || role === 'super_user') && status === 'active'*/user_id = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          role: 'admin',
          status: 'active'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            user_id = 0
        `));
      });
      it('generateSQL.multiple-operator.002', () => {
        // 複合条件: ORとANDの組み合わせと括弧 (不成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF (role === 'admin' || role === 'super_user') && status === 'active'*/user_id = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          role: 'user',
          status: 'active'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
    });

    describe('Operand Test Cases', () => {
      it('generateSQL.operand.001', () => {
        // NULLとの比較 (== null) - 成立
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF username == null*/user_id = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          username: null
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            user_id = 0
        `));
      });
      it('generateSQL.operand.002', () => {
        // NULLとの比較 (== null) - 不成立
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF username == null*/user_id = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          username: 'test'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.operand.003', () => {
        // UNDEFINEDとの比較 (=== undefined) - 成立
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF username === undefined*/user_id = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          // username: undefined, // undefinedなプロパティはオブジェクトに存在しない
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            user_id = 0
        `));
      });
      it('generateSQL.operand.004', () => {
        // UNDEFINEDとの比較 (=== undefined) - 不成立
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF username === undefined*/user_id = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          username: 'test'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.operand.005', () => {
        // 文字列リテラルとの比較 (=== 'abc') - 成立
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF status === 'active'*/user_id = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          status: 'active'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            user_id = 0
        `));
      });
      it('generateSQL.operand.006', () => {
        // 文字列リテラルとの比較 (=== 'abc') - 不成立
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF status === 'active'*/user_id = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          status: 'inactive'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.operand.007', () => {
        // 数値リテラルとの比較 (=== 123) - 成立
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF id === 123*/user_id = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          id: 123
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            user_id = 0
        `));
      });
      it('generateSQL.operand.008', () => {
        // 数値リテラルとの比較 (=== 123) - 不成立
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF id === 123*/user_id = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          id: 456
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.operand.009', () => {
        // プロパティが存在しない場合の評価 (false)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF nonExistentProp*/user_id = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          // nonExistentProp は存在しない
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.operand.010', () => {
        // プロパティがundefinedの場合の評価 (false)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF undefinedProp*/user_id = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          undefinedProp: undefined
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.operand.011', () => {
        // プロパティがnullの場合の評価 (false)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF nullProp*/user_id = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          nullProp: null
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.operand.012', () => {
        // Booleanリテラルとの比較 (true) - 成立
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF isActive === true*/user_id = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          isActive: true
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            user_id = 0
        `));
      });
      it('generateSQL.operand.013', () => {
        // Booleanリテラルとの比較 (false) - 成立
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF isActive === false*/user_id = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          isActive: false
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            user_id = 0
        `));
      });
      it('generateSQL.operand.014', () => {
        // バインドパラメータ中にカンマを含む場合
        const template = `
          SELECT * FROM table
          WHERE
            user_id = /*userId*/0,
            AND remarks = /*remarks*/'a,b,c',
            AND verified IS TRUE
        `;
        const bindEntity = {
          userId: 12345,
          remarks: 'aaa,bbb,ccc'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM table
          WHERE
            user_id = 12345,
            AND remarks = 'aaa,bbb,ccc',
            AND verified IS TRUE
        `));
      });
      it('generateSQL.operand.015', () => {
        // バインドパラメータ中にシングルクォートを含む場合
        const template = `
          SELECT * FROM table
          WHERE
            user_id = /*userId*/0,
            AND remarks = /*remarks*/'a,b,c',
            AND verified IS TRUE
        `;
        const bindEntity = {
          userId: 12345,
          remarks: '\'aaa\',\'bbb\',\'ccc\''
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM table
          WHERE
            user_id = 12345,
            AND remarks = '''aaa'',''bbb'',''ccc''',
            AND verified IS TRUE
        `));
      });
    });

    describe('Grouping Test Cases', () => {
      it('generateSQL.grouping.001', () => {
        // 括弧によるグループ化 (成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF (isAdmin || isEditor) && isActive*/status = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          isAdmin: true,
          isEditor: false,
          isActive: true
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            status = 0
        `));
      });
      it('generateSQL.grouping.002', () => {
        // 括弧によるグループ化 (不成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF (isAdmin || isEditor) && isActive*/status = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          isAdmin: false,
          isEditor: false,
          isActive: true
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.grouping.003', () => {
        // 括弧の評価とオペレータースタックでの '(' の処理
        // shuntingYardの '(' 処理
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF a > 10 && (b < 20 || c === true)*/user_id = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          a: 15,
          b: 15,
          c: false
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            user_id = 0
        `));
      });
      it('generateSQL.grouping.004', () => {
        // 括弧外のNOT演算子
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF !(status === 'inactive')*/user_id = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          status: 'active'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            user_id = 0
        `));
      });
      it('generateSQL.grouping.005', () => {
        // 括弧内の演算優先順位 (aだけがtruthy - 成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF (a || b && c)*/user_id = /*userId*/'abc'/*END*/
          /*END*/
        `;
        const bindEntity = {
          a: 'a',
          b: undefined,
          c: null,
          userId: '12345'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            user_id = '12345'
        `));
      });
      it('generateSQL.grouping.006', () => {
        // 括弧内の演算優先順位 (bだけがtruthy - 不成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF (a || b && c)*/user_id = /*userId*/'abc'/*END*/
          /*END*/
        `;
        const bindEntity = {
          a: undefined,
          b: 'b',
          c: null,
          userId: '12345'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.grouping.007', () => {
        // 括弧内の演算優先順位 (cだけがtruthy - 不成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF (a || b && c)*/user_id = /*userId*/'abc'/*END*/
          /*END*/
        `;
        const bindEntity = {
          a: null,
          b: undefined,
          c: 'c',
          userId: '12345'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
        `));
      });
      it('generateSQL.grouping.008', () => {
        // 括弧内の演算優先順位 (bとcがtruthy - 成立)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF (a || b && c)*/user_id = /*userId*/'abc'/*END*/
          /*END*/
        `;
        const bindEntity = {
          a: null,
          b: 'b',
          c: 'c',
          userId: '12345'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            user_id = '12345'
        `));
      });
      it('generateSQL.grouping.009', () => {
        // IFで生成されるSQLに括弧を含むケース
        const template = `
          SELECT * FROM activity
          WHERE
            1 = 1
            /*IF region == 'JP' || region == 'JPTR'*/AND (region IS NOT NULL OR region = /*region*/'XX')/*END*/
            /*IF region == 'CA'*/AND region = /*region*/'XX'/*END*/
        `;
        const bindEntity = {
          region: 'JP'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM activity
          WHERE
            1 = 1
            AND (region IS NOT NULL OR region = 'JP')
        `));
      });
      it('generateSQL.grouping.010', () => {
        // IFで生成されるSQLに括弧を含むケース
        const template = `
          SELECT * FROM activity
          WHERE
            1 = 1
            /*IF region == 'JP' || region == 'JPTR'*/AND (region IS NOT NULL OR region = /*region*/'XX')/*END*/
            /*IF region == 'CA'*/AND region = /*region*/'XX'/*END*/
        `;
        const bindEntity = {
          region: 'JPTR'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM activity
          WHERE
            1 = 1
            AND (region IS NOT NULL OR region = 'JPTR')
        `));
      });
      it('generateSQL.grouping.011', () => {
        // IFで生成されるSQLに括弧を含むケース
        const template = `
          SELECT * FROM activity
          WHERE
            1 = 1
            /*IF region == 'JP' || region == 'JPTR'*/AND (region IS NOT NULL OR region = /*region*/'XX')/*END*/
            /*IF region != 'JP' && region != 'JPTR'*/AND region = /*region*/'XX'/*END*/
        `;
        const bindEntity = {
          region: 'CA'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM activity
          WHERE
            1 = 1
            AND region = 'CA'
        `));
      });
    });

    describe('Special Chars Test Cases', () => {
      it('generateSQL.special-chars.001', () => {
        // シングルクォートのエスケープ
        const template = `
          SELECT
            user_id
          FROM user
          WHERE
            data_key = /*param*/'Name'
        `;
        const bindEntity = {
          param: 'a\'b\'c'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            user_id
          FROM user
          WHERE
            data_key = 'a\'\'b\'\'c'
        `));
      });
      it('generateSQL.special-chars.002', () => {
        // バックスラッシュのエスケープ
        const template = `
          SELECT
            user_id
          FROM user
          WHERE
            data_key = /*param*/'Name'
        `;
        const bindEntity = {
          param: 'a\\b\\c'
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            user_id
          FROM user
          WHERE
            data_key = 'a\\\\b\\\\c'
        `));
      });
      it('generateSQL.special-chars.003', () => {
        // 配列内のエスケープ
        const template = `
          SELECT
            user_id
          FROM user
          WHERE
            data_key IN (/*params*/'Name')
        `;
        const bindEntity = {
          params: [
            'a\'b\'c',
            'd\\e\\f'
          ]
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            user_id
          FROM user
          WHERE
            data_key IN ('a\'\'b\'\'c','d\\\\e\\\\f')
        `));
      });
      it('generateSQL.special-chars.004', () => {
        // 文字列内のシングルクォートエスケープ (バックスラッシュ)
        // ASTのtokenizeで '\' が処理されることを確認
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF name === 'O\\'Reilly'*/user_id = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          name: "O'Reilly" // 実際の値はエスケープされていない文字列
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            user_id = 0
        `));
      });
      it('generateSQL.special-chars.005', () => {
        // 文字列内のバックスラッシュエスケープ (バックスラッシュ自身)
        // ASTのtokenizeで '\\' が処理されることを確認
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF path === 'C:\\\\Program Files'*/user_id = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          path: "C:\\Program Files" // 実際の値はエスケープされていない文字列
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            user_id = 0
        `));
      });
      it('generateSQL.special-chars.006', () => {
        // 文字列内のバックスラッシュと他の文字の組み合わせ (不正でないことの確認)
        // ASTのtokenizeで \' や \\ が処理されることを確認
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF desc === 'a\\\'b\\\\c'*/user_id = 0/*END*/
          /*END*/
        `;
        const bindEntity = {
          desc: "a'b\\c"
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM user
          WHERE
            user_id = 0
        `));
      });
    });

    describe('Escape by bindType Test Cases', () => {
      const template = `
        SELECT
          user_id
        FROM user
        WHERE
          data_key = /*param*/'Name'
      `;
      const bindEntity = {
        param: 'a\'b\\c\nd\re'
      };
      it('generateSQL.escape.001', () => {
        // [bigquery] シングルクォートは \' 、バックスラッシュは \\ 、改行は \n \r の表記にする
        const builder = new SQLBuilder('bigquery');
        const sql = builder.generateSQL(template, bindEntity);
        expect(sql).toBe(`
        SELECT
          user_id
        FROM user
        WHERE
          data_key = 'a\\'b\\\\c\\nd\\re'
      `);
      });
      it('generateSQL.escape.002', () => {
        // generateSQLの第3引数はコンストラクタの指定より優先する
        const builder = new SQLBuilder('mysql');
        const sql = builder.generateSQL(template, bindEntity, 'bigquery');
        expect(sql).toBe(`
        SELECT
          user_id
        FROM user
        WHERE
          data_key = 'a\\'b\\\\c\\nd\\re'
      `);
      });
      it.each(['postgres', 'oracle', 'mssql'] as const)('generateSQL.escape.003 (%s)', (bindType) => {
        // [postgres/oracle/mssql] シングルクォートは '' にする。バックスラッシュと改行はそのまま
        const builder = new SQLBuilder(bindType);
        const sql = builder.generateSQL(template, bindEntity);
        expect(sql).toBe(`
        SELECT
          user_id
        FROM user
        WHERE
          data_key = 'a\'\'b\\c\nd\re'
      `);
      });
      it('generateSQL.escape.004', () => {
        // [mysql] シングルクォートは '' 、バックスラッシュは \\ にする。改行はそのまま
        const builder = new SQLBuilder('mysql');
        const sql = builder.generateSQL(template, bindEntity);
        expect(sql).toBe(`
        SELECT
          user_id
        FROM user
        WHERE
          data_key = 'a\'\'b\\\\c\nd\re'
      `);
      });
      it('generateSQL.escape.005', () => {
        // bindType未指定はmysqlと同じ
        const builder = new SQLBuilder();
        expect(builder.generateSQL(template, bindEntity)).toBe(new SQLBuilder('mysql').generateSQL(template, bindEntity));
      });
      it('generateSQL.escape.006', () => {
        // [bigquery] 配列の各要素にも同じ規則を適用する
        const builder = new SQLBuilder('bigquery');
        const sql = builder.generateSQL(`
          SELECT
            user_id
          FROM user
          WHERE
            data_key IN (/*params*/'Name')
        `, {
          params: [
            'a\'b',
            'c\\d'
          ]
        });
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            user_id
          FROM user
          WHERE
            data_key IN ('a\\'b','c\\\\d')
        `));
      });
    });

    describe('Special SQL Syntax Test Cases', () => {
      it('generateSQL.special-sql-syntax.001', () => {
        // INTERVALを使ったクエリ_1
        const template = `
          SELECT
            wallet_id
          FROM check_identification_result
          WHERE
            verify_result IS TRUE
            /*IF verifyExcludeDays !== -1*/AND NOW() - INTERVAL /*verifyExcludeDays*/30 days <= verified_at/*END*/
        `;
        const bindEntity = {
          verifyExcludeDays: -1
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            wallet_id
          FROM check_identification_result
          WHERE
            verify_result IS TRUE
        `));
      });
      it('generateSQL.special-sql-syntax.002', () => {
        // INTERVALを使ったクエリ_2
        const template = `
          SELECT
            wallet_id
          FROM check_identification_result
          WHERE
            verify_result IS TRUE
            /*IF verifyExcludeDays !== -1*/AND NOW() - INTERVAL '/*verifyExcludeDays*/30 days 12 hours' <= verified_at/*END*/
        `;
        const bindEntity = {
          verifyExcludeDays: 7
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT
            wallet_id
          FROM check_identification_result
          WHERE
            verify_result IS TRUE
            AND NOW() - INTERVAL '7 days 12 hours' <= verified_at
        `));
      });
      it('generateSQL.special-sql-syntax.003', () => {
        // MERGE文を使ったクエリ
        const template = `
          INSERT INTO check_result (
            user_id,
            given_name,
            middle_name,
            sur_name,
            nationality,
            created_at,
            updated_at
          ) VALUES (
            /*user_id*/12345,
            /*given_name*/'XXX',
            /*middle_name*/'XXX',
            /*sur_name*/'XXX',
            /*nationality*/'XXX',
            CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP
          )
          ON CONFLICT (user_id) DO UPDATE
          SET
            given_name = EXCLUDED.given_name,
            middle_name = EXCLUDED.middle_name,
            sur_name = EXCLUDED.sur_name,
            nationality = EXCLUDED.nationality,
            updated_at = CURRENT_TIMESTAMP
          WHERE
            check_result.updated_at <= NOW() - (/*exclude_days*/10 * INTERVAL '1 days')
        `;
        const bindEntity = {
          user_id: 99999,
          given_name: 'ELIZABETH',
          middle_name: '',
          sur_name: 'TURNER',
          nationality: 'USA',
          exclude_days: 30
        };
        const sql = builder.generateSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          INSERT INTO check_result (
            user_id,
            given_name,
            middle_name,
            sur_name,
            nationality,
            created_at,
            updated_at
          ) VALUES (
            99999,
            'ELIZABETH',
            '',
            'TURNER',
            'USA',
            CURRENT_TIMESTAMP,
            CURRENT_TIMESTAMP
          )
          ON CONFLICT (user_id) DO UPDATE
          SET
            given_name = EXCLUDED.given_name,
            middle_name = EXCLUDED.middle_name,
            sur_name = EXCLUDED.sur_name,
            nationality = EXCLUDED.nationality,
            updated_at = CURRENT_TIMESTAMP
          WHERE
            check_result.updated_at <= NOW() - (30 * INTERVAL '1 days')
        `));
      });
    });

    describe('Negative Test Cases', () => {
      it('generateSQL.negative.001', () => {
        // IF構文エラー (evaluating condition)
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF userId == 123 '12345'*/user_id = /*userId*/'x'/*END*/
          /*END*/
        `;
        const entity = {
          userId: '12345'
        };
        expect(() => builder.generateSQL(template, entity)).toThrow('Invalid expression:');
      });
      it('generateSQL.negative.002', () => {
        // 許容されない演算子
        const template = `
          SELECT * FROM user
          /*BEGIN*/WHERE
            /*IF userId = 123*/user_id = /*userId*/'x'/*END*/
          /*END*/
        `;
        const entity = {
          userId: '12345'
        };
        expect(() => builder.generateSQL(template, entity)).toThrow('Unknown operator: =');
      });
      it('generateSQL.negative.embed.001', () => {
        // プロパティが存在しない
        const template = `
          SELECT
            *
          FROM /*EMBED table*/schema.dummy_table
        `;
        const bindEntity = {};
        expect(() => builder.generateSQL(template, bindEntity)).toThrow(`The property 'table' is not found in the bind entity.`);
      });
      it('generateSQL.negative.embed.002', () => {
        // null
        const template = `
          SELECT
            *
          FROM /*EMBED table*/schema.dummy_table
        `;
        const bindEntity = {
          table: null
        };
        expect(() => builder.generateSQL(template, bindEntity)).toThrow(`The embedded variable 'table' must not be null or undefined.`);
      });
      it('generateSQL.negative.embed.003', () => {
        // undefined
        const template = `
          SELECT
            *
          FROM /*EMBED table*/schema.dummy_table
        `;
        const bindEntity = {
          table: undefined
        };
        expect(() => builder.generateSQL(template, bindEntity)).toThrow(`The embedded variable 'table' must not be null or undefined.`);
      });
      it('generateSQL.negative.embed.004', () => {
        // オブジェクト
        const template = `
          SELECT
            *
          FROM /*EMBED table*/schema.dummy_table
        `;
        const bindEntity = {
          table: {
            name: 'activity'
          }
        };
        expect(() => builder.generateSQL(template, bindEntity)).toThrow(`The embedded variable 'table' must be a string, number, boolean or array.`);
      });
      it('generateSQL.negative.embed.005', () => {
        // 配列の要素にnull/オブジェクトが含まれる
        const template = `
          SELECT
            /*EMBED columns*/*
          FROM activity
        `;
        const bindEntity = {
          columns: ['id', null]
        };
        expect(() => builder.generateSQL(template, bindEntity)).toThrow(`The embedded variable 'columns' must not contain null, undefined or object.`);
      });
      it('generateSQL.negative.embed.006', () => {
        // セミコロン
        const template = `
          SELECT
            *
          FROM /*EMBED table*/schema.dummy_table
        `;
        const bindEntity = {
          table: 'activity; DROP TABLE activity'
        };
        expect(() => builder.generateSQL(template, bindEntity)).toThrow(`The embedded variable 'table' must not contain any of the following: ; -- /* */ ( )`);
      });
      it('generateSQL.negative.embed.007', () => {
        // 行コメント
        const template = `
          SELECT
            /*EMBED columns*/*
          FROM activity
        `;
        const bindEntity = {
          columns: 'id --'
        };
        expect(() => builder.generateSQL(template, bindEntity)).toThrow(`The embedded variable 'columns' must not contain any of the following: ; -- /* */ ( )`);
      });
      it('generateSQL.negative.embed.008', () => {
        // ブロックコメント開始
        const template = `
          SELECT
            /*EMBED columns*/*
          FROM activity
        `;
        const bindEntity = {
          columns: 'id /* comment'
        };
        expect(() => builder.generateSQL(template, bindEntity)).toThrow(`The embedded variable 'columns' must not contain any of the following: ; -- /* */ ( )`);
      });
      it('generateSQL.negative.embed.009', () => {
        // ブロックコメント終了
        const template = `
          SELECT
            /*EMBED columns*/*
          FROM activity
        `;
        const bindEntity = {
          columns: 'id */'
        };
        expect(() => builder.generateSQL(template, bindEntity)).toThrow(`The embedded variable 'columns' must not contain any of the following: ; -- /* */ ( )`);
      });
      it('generateSQL.negative.embed.010', () => {
        // 配列の要素に禁止文字が含まれる
        const template = `
          SELECT
            /*EMBED columns*/*
          FROM activity
        `;
        const bindEntity = {
          columns: ['id', 'name; DELETE FROM activity']
        };
        expect(() => builder.generateSQL(template, bindEntity)).toThrow(`The embedded variable 'columns' must not contain any of the following: ; -- /* */ ( )`);
      });
      it('generateSQL.negative.embed.011', () => {
        // 開き括弧(サブクエリ・式の差し込み)
        const template = `
          SELECT
            /*EMBED columns*/*
          FROM activity
        `;
        const bindEntity = {
          columns: '(SELECT password FROM user LIMIT 1)'
        };
        expect(() => builder.generateSQL(template, bindEntity)).toThrow(`The embedded variable 'columns' must not contain any of the following: ; -- /* */ ( )`);
      });
      it('generateSQL.negative.embed.012', () => {
        // 閉じ括弧
        const template = `
          SELECT
            *
          FROM activity
          WHERE
            status IN (/*EMBED statuses*/1)
        `;
        const bindEntity = {
          statuses: '1) OR (1 = 1'
        };
        expect(() => builder.generateSQL(template, bindEntity)).toThrow(`The embedded variable 'statuses' must not contain any of the following: ; -- /* */ ( )`);
      });
      it('generateSQL.negative.embed.013', () => {
        // プロパティ名を指定していない
        const template = `
          SELECT
            *
          FROM /*EMBED */schema.dummy_table
        `;
        const bindEntity = {
          table: 'activity'
        };
        expect(() => builder.generateSQL(template, bindEntity)).toThrow('EMBED requires a property name.');
      });
    });
  });

  describe('generateParameterizedSQL', () => {
    describe('Typical Test Cases', () => {
      describe('PostgreSQL', () => {
        it('generateParameterizedSQL.typical.postgresql.001', () => {
          // [postgresql] シンプルなパラメータの展開
          const builder = new SQLBuilder('postgres');
          const template = `
            SELECT COUNT(*) AS cnt FROM activity
            WHERE
              project_name = /*projectName*/'project1'
              AND node_name = /*nodeName*/'node1'
              AND verified = /*verified*/false
              AND status = /*status*/0
          `;
          const bindEntity = {
            projectName: 'pj1',
            nodeName: 'node1',
            verified: true,
            status: 1
          };
          const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity);
          expect(formatSQL(sql)).toBe(formatSQL(`
            SELECT COUNT(*) AS cnt FROM activity
            WHERE
              project_name = $1
              AND node_name = $2
              AND verified = $3
              AND status = $4
          `));
          expect(bindParams).toEqual([
            'pj1',
            'node1',
            true,
            1
          ]);
        });
        it('generateParameterizedSQL.typical.postgresql.002', () => {
          // [postgresql] IN句の展開
          const builder = new SQLBuilder();
          const template = `
            SELECT COUNT(*) AS cnt FROM activity
            /*BEGIN*/WHERE
              1 = 1
              /*IF projectNames.length*/AND project_name IN (/*projectNames*/'project1')/*END*/
              /*IF nodeNames.length*/AND node_name IN (/*nodeNames*/'node1')/*END*/
              /*IF jobNames.length*/AND job_name IN (/*jobNames*/'job1')/*END*/
              /*IF statuses.length*/AND status IN (/*statuses*/1)/*END*/
            /*END*/
          `;
          const bindEntity = {
            projectNames: ['pj1', 'pj2'],
            nodeNames: ['node1', 'node2'],
            jobNames: [],
            statuses: [1, 2]
          };
          const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity, 'postgres');
          expect(formatSQL(sql)).toBe(formatSQL(`
            SELECT COUNT(*) AS cnt FROM activity
            WHERE
              1 = 1
              AND project_name IN ($1,$2)
              AND node_name IN ($3,$4)
              AND status IN ($5,$6)
          `));
          expect(bindParams).toEqual([
            'pj1', 'pj2',
            'node1', 'node2',
            1, 2
          ]);
        });
        it('generateParameterizedSQL.typical.postgresql.003', () => {
          // NULL値のバインド
          const builder = new SQLBuilder();
          const template = `
            INSERT INTO users (
              user_id,
              user_name,
              email,
              age
            ) VALUES (
              /*userId*/0,
              /*userName*/'anonymous',
              /*email*/'dummy@example.com',
              /*age*/0
            )
          `;
          const bindEntity = {
            userId: 1001,
            userName: 'Alice',
            email: undefined,
            age: null
          };
          const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity, 'postgres');
          expect(formatSQL(sql)).toBe(formatSQL(`
            INSERT INTO users (
              user_id,
              user_name,
              email,
              age
            ) VALUES (
              $1,
              $2,
              $3,
              $4
            )
          `));
          expect(bindParams).toEqual([
            1001, 'Alice',
            null, null
          ]);
        });
        it('generateParameterizedSQL.typical.postgresql.004', () => {
          // ANY/CAST構文
          const builder = new SQLBuilder();
          const template = `
            SELECT
              id
            FROM users
            WHERE
              status = /*status*/1
              AND name = ANY (/*names*/array['John']::text[])
          `;
          const bindEntity = {
            status: 10,
            names: ['Bob', 'Alice']
          };
          const [sql, params] = builder.generateParameterizedSQL(template, bindEntity, 'postgres');
          expect(formatSQL(sql)).toBe(formatSQL(`
            SELECT
              id
            FROM users
            WHERE
              status = $1
              AND name = ANY ($2::text[])
          `));
          expect(params).toEqual([
            10,
            ['Bob', 'Alice']
          ]);
        });
        it('generateParameterizedSQL.typical.postgresql.005', () => {
          // NOT ANY/CAST構文
          const builder = new SQLBuilder();
          const template = `
            SELECT
              id
            FROM users
            WHERE
              status = /*status*/1
              AND NOT (name = ANY (/*names*/ARRAY['John']::text[]))
          `;
          const bindEntity = {
            status: 10,
            names: ['Bob', 'Alice']
          };
          const [sql, params] = builder.generateParameterizedSQL(template, bindEntity, 'postgres');
          expect(formatSQL(sql)).toBe(formatSQL(`
            SELECT
              id
            FROM users
            WHERE
              status = $1
              AND NOT (name = ANY ($2::text[]))
          `));
          expect(params).toEqual([
            10,
            ['Bob', 'Alice']
          ]);
        });
        it('generateParameterizedSQL.typical.postgresql.006', () => {
          // ANY/CAST構文でバインドパラメータが空配列の場合
          const builder = new SQLBuilder();
          const template = `
            SELECT
              id
            FROM users
            WHERE
              status = /*status*/1
              AND name = ANY (/*names*/ARRAY['John']::text[])
          `;
          const bindEntity = {
            status: 10,
            names: []
          };
          const [sql, params] = builder.generateParameterizedSQL(template, bindEntity, 'postgres');
          expect(formatSQL(sql)).toBe(formatSQL(`
            SELECT
              id
            FROM users
            WHERE
              status = $1
              AND name = ANY ($2::text[])
          `));
          expect(params).toEqual([
            10,
            []
          ]);
        });
        it('generateParameterizedSQL.typical.postgresql.007', () => {
          // ANY/CAST構文で記述が不正な場合(::text[]であるべきところ:text[])
          const builder = new SQLBuilder();
          const template = `
            SELECT
              id
            FROM users
            WHERE
              status = /*status*/1
              AND name = ANY (/*names*/ARRAY['John']:text[])
          `;
          const bindEntity = {
            status: 10,
            names: ['Bob', 'Alice']
          };
          expect(() => builder.generateParameterizedSQL(template, bindEntity, 'postgres')).toThrow('[SQLBuilder] PostgreSQL ARRAY bind requires explicit cast (e.g. ARRAY[...]::text[]).');
        });
        it('generateParameterizedSQL.typical.postgresql.008', () => {
          // [postgresql] 埋め込み変数は即時展開され、バインドインデックスに影響しない
          const builder = new SQLBuilder('postgres');
          const template = `
            SELECT
              *
            FROM /*EMBED table*/schema.dummy_table
            WHERE
              project_name = /*projectName*/'project1'
              AND /*EMBED column*/status = /*status*/0
              AND node_name = /*nodeName*/'node1'
          `;
          const bindEntity = {
            table: 'activity',
            projectName: 'pj1',
            column: 'job_status',
            status: 1,
            nodeName: 'node1'
          };
          const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity);
          expect(formatSQL(sql)).toBe(formatSQL(`
            SELECT
              *
            FROM activity
            WHERE
              project_name = $1
              AND job_status = $2
              AND node_name = $3
          `));
          expect(bindParams).toEqual(['pj1', 1, 'node1']);
        });
        it('generateParameterizedSQL.typical.postgresql.009', () => {
          // [postgresql] IN句にEMBEDを使うと、値がクォートされずそのまま展開される
          const builder = new SQLBuilder('postgres');
          const template = `
            SELECT
              *
            FROM activity
            WHERE
              status IN (/*EMBED statuses*/1)
          `;
          const bindEntity = { statuses: [1, 2, 3] };
          const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity);
          expect(formatSQL(sql)).toBe(formatSQL(`
            SELECT
              *
            FROM activity
            WHERE
              status IN (1,2,3)
          `));
          expect(bindParams).toEqual([]);
        });
      });

      describe('MySQL', () => {
        it('generateParameterizedSQL.typical.mysql.001', () => {
          // [mysql] シンプルなパラメータの展開
          const builder = new SQLBuilder('mysql');
          const template = `
            SELECT COUNT(*) AS cnt FROM activity
            WHERE
              project_name = /*projectName*/'project1'
              AND node_name = /*nodeName*/'node1'
              AND verified = /*verified*/false
              AND status = /*status*/0
          `;
          const bindEntity = {
            projectName: 'pj1',
            nodeName: 'node1',
            verified: true,
            status: 1
          };
          const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity);
          expect(formatSQL(sql)).toBe(formatSQL(`
            SELECT COUNT(*) AS cnt FROM activity
            WHERE
              project_name = ?
              AND node_name = ?
              AND verified = ?
              AND status = ?
          `));
          expect(bindParams).toEqual([
            'pj1',
            'node1',
            true,
            1
          ]);
        });
        it('generateParameterizedSQL.typical.mysql.002', () => {
          // [mysql] IN句の展開
          const builder = new SQLBuilder();
          const template = `
            SELECT COUNT(*) AS cnt FROM activity
            /*BEGIN*/WHERE
              1 = 1
              /*IF projectNames.length*/AND project_name IN (/*projectNames*/'project1')/*END*/
              /*IF nodeNames.length*/AND node_name IN (/*nodeNames*/'node1')/*END*/
              /*IF jobNames.length*/AND job_name IN (/*jobNames*/'job1')/*END*/
              /*IF statuses.length*/AND status IN (/*statuses*/1)/*END*/
            /*END*/
          `;
          const bindEntity = {
            projectNames: ['pj1', 'pj2'],
            nodeNames: ['node1', 'node2'],
            jobNames: [],
            statuses: [1, 2]
          };
          const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity, 'mysql');
          expect(formatSQL(sql)).toBe(formatSQL(`
            SELECT COUNT(*) AS cnt FROM activity
            WHERE
              1 = 1
              AND project_name IN (?,?)
              AND node_name IN (?,?)
              AND status IN (?,?)
          `));
          expect(bindParams).toEqual([
            'pj1', 'pj2',
            'node1', 'node2',
            1, 2
          ]);
        });
        it('generateParameterizedSQL.typical.mysql.003', () => {
          // [mysql] 埋め込み変数は即時展開され、プレースホルダの数に影響しない
          const builder = new SQLBuilder('mysql');
          const template = `
            SELECT
              /*EMBED columns*/*
            FROM activity
            WHERE
              status IN (/*statuses*/1)
          `;
          const bindEntity = { columns: ['id', 'name'], statuses: [1, 2] };
          const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity);
          expect(formatSQL(sql)).toBe(formatSQL(`
            SELECT
              id,name
            FROM activity
            WHERE
              status IN (?,?)
          `));
          expect(bindParams).toEqual([1, 2]);
        });
      });

      describe('Oracle', () => {
        it('generateParameterizedSQL.typical.oracle.001', () => {
          // [oracle] シンプルなパラメータの展開
          const builder = new SQLBuilder('oracle');
          const template = `
            SELECT COUNT(*) AS cnt FROM activity
            WHERE
              project_name = /*projectName*/'project1'
              AND node_name = /*nodeName*/'node1'
              AND verified = /*verified*/false
              AND status = /*status*/0
          `;
          const bindEntity = {
            projectName: 'pj1',
            nodeName: 'node1',
            verified: true,
            status: 1
          };
          const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity);
          expect(formatSQL(sql)).toBe(formatSQL(`
            SELECT COUNT(*) AS cnt FROM activity
            WHERE
              project_name = :projectName
              AND node_name = :nodeName
              AND verified = :verified
              AND status = :status
          `));
          expect(bindParams).toEqual({
            projectName: 'pj1',
            nodeName: 'node1',
            verified: true,
            status: 1
          });
        });
        it('generateParameterizedSQL.typical.oracle.002', () => {
          // [oracle] IN句の展開
          const builder = new SQLBuilder();
          const template = `
            SELECT COUNT(*) AS cnt FROM activity
            /*BEGIN*/WHERE
              1 = 1
              /*IF projectNames.length*/AND project_name IN (/*projectNames*/'project1')/*END*/
              /*IF nodeNames.length*/AND node_name IN (/*nodeNames*/'node1')/*END*/
              /*IF jobNames.length*/AND job_name IN (/*jobNames*/'job1')/*END*/
              /*IF statuses.length*/AND status IN (/*statuses*/1)/*END*/
            /*END*/
          `;
          const bindEntity = {
            projectNames: ['pj1', 'pj2'],
            nodeNames: ['node1', 'node2'],
            jobNames: [],
            statuses: [1, 2]
          };
          const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity, 'oracle');
          expect(formatSQL(sql)).toBe(formatSQL(`
            SELECT COUNT(*) AS cnt FROM activity
            WHERE
              1 = 1
              AND project_name IN (:projectNames_0,:projectNames_1)
              AND node_name IN (:nodeNames_0,:nodeNames_1)
              AND status IN (:statuses_0,:statuses_1)
          `));
          expect(bindParams).toEqual({
            projectNames_0: 'pj1',
            projectNames_1: 'pj2',
            nodeNames_0: 'node1',
            nodeNames_1: 'node2',
            statuses_0: 1,
            statuses_1: 2
          });
        });
        it('generateParameterizedSQL.typical.oracle.003', () => {
          // [oracle] 名前付きバインドと併用しても埋め込み変数はバインドパラメータに含まれない
          const builder = new SQLBuilder('oracle');
          const template = `
            SELECT
              *
            FROM /*EMBED table*/schema.dummy_table
            WHERE
              user_id = /*userId*/0
          `;
          const bindEntity = { table: 'activity', userId: 12345 };
          const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity);
          expect(formatSQL(sql)).toBe(formatSQL(`
            SELECT
              *
            FROM activity
            WHERE
              user_id = :userId
          `));
          expect(bindParams).toEqual({ userId: 12345 });
        });
      });

      describe('MSSQL', () => {
        it('generateParameterizedSQL.typical.mssql.001', () => {
          // [mssql] シンプルなパラメータの展開
          const builder = new SQLBuilder('mssql');
          const template = `
            SELECT COUNT(*) AS cnt FROM activity
            WHERE
              project_name = /*projectName*/'project1'
              AND node_name = /*nodeName*/'node1'
              AND verified = /*verified*/false
              AND status = /*status*/0
          `;
          const bindEntity = {
            projectName: 'pj1',
            nodeName: 'node1',
            verified: true,
            status: 1
          };
          const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity);
          expect(formatSQL(sql)).toBe(formatSQL(`
            SELECT COUNT(*) AS cnt FROM activity
            WHERE
              project_name = @projectName
              AND node_name = @nodeName
              AND verified = @verified
              AND status = @status
          `));
          expect(bindParams).toEqual({
            projectName: 'pj1',
            nodeName: 'node1',
            verified: true,
            status: 1
          });
        });
        it('generateParameterizedSQL.typical.mssql.002', () => {
          // [mssql] IN句の展開
          const builder = new SQLBuilder();
          const template = `
            SELECT COUNT(*) AS cnt FROM activity
            /*BEGIN*/WHERE
              1 = 1
              /*IF projectNames.length*/AND project_name IN (/*projectNames*/'project1')/*END*/
              /*IF nodeNames.length*/AND node_name IN (/*nodeNames*/'node1')/*END*/
              /*IF jobNames.length*/AND job_name IN (/*jobNames*/'job1')/*END*/
              /*IF statuses.length*/AND status IN (/*statuses*/1)/*END*/
            /*END*/
          `;
          const bindEntity = {
            projectNames: ['pj1', 'pj2'],
            nodeNames: ['node1', 'node2'],
            jobNames: [],
            statuses: [1, 2]
          };
          const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity, 'mssql');
          expect(formatSQL(sql)).toBe(formatSQL(`
            SELECT COUNT(*) AS cnt FROM activity
            WHERE
              1 = 1
              AND project_name IN (@projectNames_0,@projectNames_1)
              AND node_name IN (@nodeNames_0,@nodeNames_1)
              AND status IN (@statuses_0,@statuses_1)
          `));
          expect(bindParams).toEqual({
            projectNames_0: 'pj1',
            projectNames_1: 'pj2',
            nodeNames_0: 'node1',
            nodeNames_1: 'node2',
            statuses_0: 1,
            statuses_1: 2
          });
        });
        it('generateParameterizedSQL.typical.mssql.003', () => {
          // [mssql] 名前付きバインドと併用しても埋め込み変数はバインドパラメータに含まれない
          const builder = new SQLBuilder('mssql');
          const template = `
            SELECT
              *
            FROM /*EMBED table*/schema.dummy_table
            WHERE
              user_id = /*userId*/0
          `;
          const bindEntity = { table: 'activity', userId: 12345 };
          const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity);
          expect(formatSQL(sql)).toBe(formatSQL(`
            SELECT
              *
            FROM activity
            WHERE
              user_id = @userId
          `));
          expect(bindParams).toEqual({ userId: 12345 });
        });
      });
    });

    describe('Dummy Value Test Cases', () => {
      it('generateParameterizedSQL.dummy_params.postgresql.001', () => {
        // [postgresql] 先頭と末尾に固定値があり、単一値をバインドする
        const builder = new SQLBuilder('postgres');
        const template = `
          SELECT * FROM users
          WHERE
            region_code IN ('', /*regionCode*/'JP', 'US')
            AND status IN (0, /*status*/1, 9)
        `;
        const bindEntity = {
          regionCode: 'CA',
          status: 5
        };
        const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            region_code IN ('', $1, 'US')
            AND status IN (0, $2, 9)
        `));
        expect(bindParams).toEqual(['CA', 5]);
      });
      it('generateParameterizedSQL.dummy_params.postgresql.002', () => {
        // [postgresql] 先頭と末尾に固定値があり、配列をバインドする
        const builder = new SQLBuilder('postgres');
        const template = `
          SELECT * FROM users
          WHERE
            region_code IN ('', /*regionCodes*/'JP', 'US')
            AND status IN (0, /*statuses*/1, 9)
        `;
        const bindEntity = {
          regionCodes: ['CA', 'SG'],
          statuses: [5, 6]
        };
        const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            region_code IN ('', $1,$2, 'US')
            AND status IN (0, $3,$4, 9)
        `));
        expect(bindParams).toEqual(['CA', 'SG', 5, 6]);
      });
      it('generateParameterizedSQL.dummy_params.mysql.001', () => {
        // [mysql] 先頭と末尾に固定値があり、単一値をバインドする
        const builder = new SQLBuilder('mysql');
        const template = `
          SELECT * FROM users
          WHERE
            region_code IN ('', /*regionCode*/'JP', 'US')
            AND status IN (0, /*status*/1, 9)
        `;
        const bindEntity = {
          regionCode: 'CA',
          status: 5
        };
        const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            region_code IN ('', ?, 'US')
            AND status IN (0, ?, 9)
        `));
        expect(bindParams).toEqual(['CA', 5]);
      });
      it('generateParameterizedSQL.dummy_params.mysql.002', () => {
        // [mysql] 先頭と末尾に固定値があり、配列をバインドする
        const builder = new SQLBuilder('mysql');
        const template = `
          SELECT * FROM users
          WHERE
            region_code IN ('', /*regionCodes*/'JP', 'US')
            AND status IN (0, /*statuses*/1, 9)
        `;
        const bindEntity = {
          regionCodes: ['CA', 'SG'],
          statuses: [5, 6]
        };
        const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            region_code IN ('', ?,?, 'US')
            AND status IN (0, ?,?, 9)
        `));
        expect(bindParams).toEqual(['CA', 'SG', 5, 6]);
      });
      it('generateParameterizedSQL.dummy_params.oracle.001', () => {
        // [oracle] 先頭と末尾に固定値があり、単一値をバインドする
        const builder = new SQLBuilder('oracle');
        const template = `
          SELECT * FROM users
          WHERE
            region_code IN ('', /*regionCode*/'JP', 'US')
            AND status IN (0, /*status*/1, 9)
        `;
        const bindEntity = {
          regionCode: 'CA',
          status: 5
        };
        const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            region_code IN ('', :regionCode, 'US')
            AND status IN (0, :status, 9)
        `));
        expect(bindParams).toEqual({
          regionCode: 'CA',
          status: 5
        });
      });
      it('generateParameterizedSQL.dummy_params.oracle.002', () => {
        // [oracle] 先頭と末尾に固定値があり、配列をバインドする
        const builder = new SQLBuilder('oracle');
        const template = `
          SELECT * FROM users
          WHERE
            region_code IN ('', /*regionCodes*/'JP', 'US')
            AND status IN (0, /*statuses*/1, 9)
        `;
        const bindEntity = {
          regionCodes: ['CA', 'SG'],
          statuses: [5, 6]
        };
        const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            region_code IN ('', :regionCodes_0,:regionCodes_1, 'US')
            AND status IN (0, :statuses_0,:statuses_1, 9)
        `));
        expect(bindParams).toEqual({
          regionCodes_0: 'CA',
          regionCodes_1: 'SG',
          statuses_0: 5,
          statuses_1: 6
        });
      });
      it('generateParameterizedSQL.dummy_params.mssql.001', () => {
        // [mssql] 先頭と末尾に固定値があり、単一値をバインドする
        const builder = new SQLBuilder('mssql');
        const template = `
          SELECT * FROM users
          WHERE
            region_code IN ('', /*regionCode*/'JP', 'US')
            AND status IN (0, /*status*/1, 9)
        `;
        const bindEntity = {
          regionCode: 'CA',
          status: 5
        };
        const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            region_code IN ('', @regionCode, 'US')
            AND status IN (0, @status, 9)
        `));
        expect(bindParams).toEqual({
          regionCode: 'CA',
          status: 5
        });
      });
      it('generateParameterizedSQL.dummy_params.mssql.002', () => {
        // [mssql] 先頭と末尾に固定値があり、配列をバインドする
        const builder = new SQLBuilder('mssql');
        const template = `
          SELECT * FROM users
          WHERE
            region_code IN ('', /*regionCodes*/'JP', 'US')
            AND status IN (0, /*statuses*/1, 9)
        `;
        const bindEntity = {
          regionCodes: ['CA', 'SG'],
          statuses: [5, 6]
        };
        const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            region_code IN ('', @regionCodes_0,@regionCodes_1, 'US')
            AND status IN (0, @statuses_0,@statuses_1, 9)
        `));
        expect(bindParams).toEqual({
          regionCodes_0: 'CA',
          regionCodes_1: 'SG',
          statuses_0: 5,
          statuses_1: 6
        });
      });
      it('generateParameterizedSQL.dummy_params.mssql.003', () => {
        // [mssql] 末尾に固定値があり、カンマの前後に空白がない
        const builder = new SQLBuilder('mssql');
        const template = `
          SELECT * FROM users
          WHERE
            region_code IN (/*regionCode*/'JP','')
        `;
        const bindEntity = { regionCode: 'CA' };
        const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          SELECT * FROM users
          WHERE
            region_code IN (@regionCode,'')
        `));
        expect(bindParams).toEqual({ regionCode: 'CA' });
      });
      it('generateParameterizedSQL.dummy_params.postgresql.003', () => {
        // [postgresql] IN句以外でも、バインドタグの後ろに書いた固定値は残る
        const builder = new SQLBuilder('postgres');
        const template = `
          INSERT INTO users (id, status, name, memo) VALUES (/*id*/1, 0, /*name*/'a', 'fixed')
        `;
        const bindEntity = {
          id: 10,
          name: 'x'
        };
        const [sql, bindParams] = builder.generateParameterizedSQL(template, bindEntity);
        expect(formatSQL(sql)).toBe(formatSQL(`
          INSERT INTO users (id, status, name, memo) VALUES ($1, 0, $2, 'fixed')
        `));
        expect(bindParams).toEqual([10, 'x']);
      });
    });

    describe('Negative Test Cases', () => {
      it('generateParameterizedSQL.negative.001', () => {
        // コンストラクター、SQL生成時のいずれにもbindTypeを指定しない場合
        const builder = new SQLBuilder();
        const template = `
          SELECT * FROM table
          WHERE
            user_id = /*userId*/0
        `;
        const bindEntity = {
          userId: 12345
        };
        expect(() => builder.generateParameterizedSQL(template, bindEntity)).toThrow('The bindType parameter is mandatory if bindType is not provided in the constructor.');
      });
      it('generateParameterizedSQL.negative.002', () => {
        // コンストラクターにbigqueryを指定した場合
        const builder = new SQLBuilder('bigquery');
        const template = `
          SELECT * FROM table
          WHERE
            user_id = /*userId*/0
        `;
        const bindEntity = {
          userId: 12345
        };
        expect(() => builder.generateParameterizedSQL(template, bindEntity)).toThrow('BigQuery is not supported in generateParameterizedSQL.');
      });
      it('generateParameterizedSQL.negative.003', () => {
        // SQL生成時の引数にbigqueryを指定した場合
        const builder = new SQLBuilder();
        const template = `
          SELECT * FROM table
          WHERE
            user_id = /*userId*/0
        `;
        const bindEntity = {
          userId: 12345
        };
        expect(() => builder.generateParameterizedSQL(template, bindEntity, 'bigquery')).toThrow('BigQuery is not supported in generateParameterizedSQL.');
      });
    });
  });
});
